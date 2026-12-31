"""Offline handoff between an older collector, its successor and a fresh gate."""
import copy
import json
from pathlib import Path
import re
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "web/tests"))
import test_pipeline as fixture
from contracts import ContractError, digest, plan_run
from snapshot import build_snapshot, collector_continuity, continuity_object
from validation import eligible_fact_references


class EventWordingContinuity(unittest.TestCase):
    def setUp(self):
        self.fixture = fixture.PipelineTests()
        self.fixture.setUp()
        self.addCleanup(self.fixture.doCleanups)
        self.store, self.contract = self.fixture.store, self.fixture.c
        self.plan = plan_run(self.contract, fixture.T)
        neutral = self.fixture.run_pipeline()
        self.neutral = self.build(neutral)
        [ref] = eligible_fact_references(neutral)
        self.neutral["factProvenance"] = {json.loads(self.store.get(ref))["factId"]: ref}
        self.seal(self.neutral)
        quote = fixture.QUOTE.replace("Vendor", "Vendor, a leading provider,")
        with patch.object(fixture, "QUOTE", quote):
            self.coverage = self.fixture.run_pipeline()
        with patch("snapshot.EVENT_JUDGMENT", re.compile(r"(?!)")):
            self.old = self.build(self.coverage)
        [ref] = eligible_fact_references(self.coverage)
        self.fact = json.loads(self.store.get(ref))
        self.old["factProvenance"] = {self.fact["factId"]: ref}
        self.seal(self.old)

    @staticmethod
    def seal(snapshot):
        snapshot["snapshotSha256"] = digest({k: v for k, v in snapshot.items() if k != "snapshotSha256"})

    def build(self, coverage, **kwargs):
        return build_snapshot(self.contract, self.plan, coverage, self.store, fixture.T, **kwargs)

    def test_next_collection_holds_inherited_event_even_without_a_new_fact(self):
        original = copy.deepcopy(self.old)
        coverage = self.fixture.run_pipeline(pages={"https://example.invalid/feed.xml": b"<rss><channel/></rss>"})
        self.assertFalse(list(eligible_fact_references(coverage)))
        next_run = self.build(coverage, previous=self.old, trust_previous=True)
        self.assertEqual(self.old, original)
        self.assertEqual(next_run["parentSnapshotSha256"], digest(original))
        self.assertEqual(next_run["events"], [])
        self.assertEqual(next_run["evidence"], [])
        self.assertNotIn(self.fact["factId"], next_run.get("factProvenance", {}))
        [hold] = next_run["reviewQueue"]
        self.assertEqual(continuity_object(self.store, hold["receiptSha256"])["candidate"]["quote"], self.fact["quote"])
        replay = collector_continuity(next_run, self.contract, coverage, self.store)
        gate = self.build(coverage, previous=self.neutral, continuity=replay)
        self.assertEqual(gate["events"], self.neutral["events"])
        self.assertEqual(gate["evidence"], self.neutral["evidence"])
        self.assertEqual(gate["reviewQueue"].count(hold), 1)

    def test_pre_fix_gate_uses_proof_already_in_archive(self):
        continuity = collector_continuity(self.old, self.contract, self.coverage, self.store)
        objects = set(self.store._path("objects").iterdir())
        result = self.build(self.coverage, previous=self.neutral, continuity=continuity)
        self.assertEqual(result["events"], self.neutral["events"])
        self.assertEqual(result["evidence"], self.neutral["evidence"])
        [hold] = [q for q in result["reviewQueue"] if q["reason"] == "EVENT_WORDING_REVIEW_REQUIRED"]
        self.assertIn(self.store._path("objects/" + hold["receiptSha256"]), objects)
        self.assertEqual(continuity_object(self.store, hold["receiptSha256"]), self.fact)
        replay = collector_continuity(result, self.contract, self.coverage, self.store)
        self.assertIn(hold, replay["reviewQueue"])

    def test_gate_without_baseline_has_no_orphaned_round_marker(self):
        continuity = collector_continuity(self.old, self.contract, self.coverage, self.store)
        result = self.build(self.coverage, continuity=continuity)
        self.assertEqual(result["events"], [])
        self.assertEqual([item["reason"] for item in result["reviewQueue"]], ["EVENT_WORDING_REVIEW_REQUIRED"])
        self.assertEqual(result["pendingFacts"][0]["fact"], self.fact)
        collector_continuity(result, self.contract, self.coverage, self.store)

    def test_collector_drops_only_fields_supported_by_held_event_across_policy_change(self):
        quote = self.fact["quote"].replace("million", "million in a Series B round")
        with patch.object(fixture, "QUOTE", quote), patch("snapshot.EVENT_JUDGMENT", re.compile(r"(?!)")):
            coverage = self.fixture.run_pipeline()
            old = self.build(coverage)
        [ref] = eligible_fact_references(coverage)
        old["factProvenance"] = {json.loads(self.store.get(ref))["factId"]: ref}
        self.assertIn("lastRound", old["supplierUpdates"]["fixture"])
        old["supplierUpdates"]["fixture"]["headlineMetric"] = {"evidenceIds": ["unrelated"]}
        self.seal(old)
        original = copy.deepcopy(old)
        self.contract["version"] = "test-v2"
        self.plan = plan_run(self.contract, fixture.T)
        empty = self.fixture.run_pipeline(pages={"https://example.invalid/feed.xml": b"<rss><channel/></rss>"})
        result = self.build(empty, previous=old, trust_previous=True)
        self.assertEqual(old, original)
        self.assertEqual(result["supplierUpdates"], {"fixture": {"headlineMetric": {"evidenceIds": ["unrelated"]}}})
        self.assertNotIn("fixture.lastRound", result["supplierUpdateDates"])
        collector_continuity(result, self.contract, empty, self.store)

    def test_resealed_changed_event_fails_before_removal(self):
        self.old["events"][0]["text"] += " leading"
        self.seal(self.old)
        with self.assertRaisesRegex(ContractError, "CONTINUITY_EVENT_CONTENT_DIFFERS"):
            self.build(self.coverage, previous=self.old, trust_previous=True)
