"""Sources added by the roster transition are collected first within their priority."""
import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'web/scripts/pipeline'))
import engine
import roster_transition as roster


class FreshSourceOrderTests(unittest.TestCase):
    def setUp(self):
        self.market = json.loads((ROOT / 'contracts/market.json').read_bytes())
        self.transition = roster.load_transition()

    def test_successor_contract_names_every_added_source(self):
        fresh = engine.added_sources(self.market)
        self.assertEqual(fresh, frozenset(self.transition['addedSources']))
        for source_id in ('bigid:official:1', 'claroty:official:1', 'veracode:official:2',
                          'delinea:official:3', 'barracuda:official:2'):
            self.assertIn(source_id, fresh)

    def test_any_other_contract_keeps_plain_rotation(self):
        changed = copy.deepcopy(self.market)
        changed['model']['timeoutSeconds'] += 1
        self.assertEqual(engine.added_sources(changed), frozenset())

    def test_never_reviewed_source_is_read_from_its_audit_cursor(self):
        class Store:
            def __init__(self, heads):
                self.heads = heads

            def read(self, name):
                return self.heads.get(name)

        reviewed = 'bigid:official:1'
        heads = {f"heads/audit-{engine.digest(reviewed)}.json": {"documents": {"https://example.test/a": {}}}}
        pipeline = object.__new__(engine.Pipeline)
        pipeline.store = Store(heads)
        self.assertFalse(pipeline._never_reviewed(reviewed))
        self.assertTrue(pipeline._never_reviewed('claroty:official:1'))
        pipeline.store = Store({f"heads/audit-{engine.digest(reviewed)}.json": {"documents": {}}})
        self.assertTrue(pipeline._never_reviewed(reviewed))

    def test_budget_spend_is_tallied_per_source_kind_and_source(self):
        pipeline = object.__new__(engine.Pipeline)
        pipeline.sources = {'bigid:official:1': {'kind': 'rss'}}
        pipeline._spend_context().source = 'bigid:official:1'
        pipeline._tally_spend('calls')
        pipeline._tally_spend('calls')
        pipeline._spend_context().source = None
        pipeline._tally_spend('documents')
        summary = pipeline.budget_spend_summary()
        self.assertEqual(summary['byKind'], {'calls|kind:rss': 2, 'documents|kind:outside-task': 1})
        self.assertEqual(summary['topSources']['calls|source:bigid:official:1'], 2)

    def test_never_reviewed_sources_keep_a_slice_of_the_model_budget(self):
        pipeline = object.__new__(engine.Pipeline)
        pipeline.held_for = {'bigid:official:1', 'claroty:official:1'}
        pipeline._spend_context().source = 'orca:official:2'
        self.assertEqual(pipeline._held_slice('calls', 160), 8)
        self.assertEqual(pipeline._held_slice('documents', 80), 4)
        self.assertEqual(pipeline._held_slice('fetches', 999), 0)
        pipeline._spend_context().source = 'bigid:official:1'
        self.assertEqual(pipeline._held_slice('calls', 160), 4)
        pipeline.held_for = {'bigid:official:1'}
        self.assertEqual(pipeline._held_slice('calls', 160), 0)
        pipeline._spend_context().source = 'orca:official:2'
        pipeline.held_for = {f'x:{i}' for i in range(100)}
        self.assertEqual(pipeline._held_slice('calls', 160), 80)
        pipeline.held_for = set()
        self.assertEqual(pipeline._held_slice('calls', 160), 0)


    def test_a_held_source_is_not_skipped_by_the_shared_budget_latch(self):
        pipeline = object.__new__(engine.Pipeline)
        pipeline.held_for = {'claroty:official:1'}
        pipeline._spend_context().source = 'claroty:official:1'
        self.assertTrue(pipeline._holds_slice())
        pipeline._spend_context().source = 'orca:official:2'
        self.assertFalse(pipeline._holds_slice())
        pipeline.held_for = set()
        pipeline._spend_context().source = 'claroty:official:1'
        self.assertFalse(pipeline._holds_slice())

if __name__ == '__main__':
    unittest.main()
