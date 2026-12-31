"""Prove that the independent publisher accepts exactly the web cohort."""
import copy
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'web/scripts/pipeline'))
from contracts import ContractError, digest
from corrections import load_policy
from publication import prepare_release
from roster_transition import BASE_SHA256, base_contract, load_transition
from separation import bridge


def read(path):
    return json.loads((ROOT / path).read_bytes())


class SecDelistingTransitionTests(unittest.TestCase):
    def setUp(self):
        self.market = read('contracts/market.json')
        self.previous = copy.deepcopy(self.market)
        self.previous['certifiedCohorts'][0]['supplierIds'].insert(14, 'varonis')

    def test_only_the_comparison_changes_and_existing_reviews_still_replay(self):
        self.assertEqual(digest(self.previous), '0d751c1fbede53eb59691646a3ad3d9736cdb52fd39046db834c91ca8179dac3')
        for contract in (self.previous, self.market):
            self.assertEqual(digest(base_contract(contract)), BASE_SHA256)
        source = 'varonis:sec_submissions'
        self.assertTrue(next(s for s in self.market['sources'] if s['id'] == source)['required'])
        self.assertEqual(bridge(self.previous, self.market, source)['currentContractSha256'], digest(self.market))
        self.assertEqual(load_policy(ROOT, self.market)['policySha256'],
                         read('web/src/data/tracker/factualCorrectionPolicy.json')['policySha256'])
        for change in ('other_supplier', 'partial', 'missing_group'):
            bad = copy.deepcopy(self.market)
            cohort = bad['certifiedCohorts'][0]
            if change == 'other_supplier':
                cohort['supplierIds'][0] = 'varonis'
            elif change == 'partial':
                cohort['allRequired'] = False
            else:
                cohort['claimGroups'].pop()
            with self.assertRaises(ContractError):
                base_contract(bad, dict(load_transition(), activatedContractSha256=digest(bad)))
            with self.assertRaises(ContractError):
                bridge(self.previous, bad, source)

    def test_publication_requires_every_key_in_the_web_proof(self):
        web = read('web/src/data/tracker/certifiedContract.json')
        cohort, = self.market['certifiedCohorts']
        self.assertTrue(cohort['allRequired'])
        self.assertEqual(cohort['supplierIds'], web['supplierIds'])
        self.assertCountEqual(cohort['claimGroups'], web['components'])
        proof = read('web/src/data/generated/certifiedVerification.json')
        keys = [claim['key'] for claim in proof['verifiedClaims']]
        self.assertEqual(len(keys), 75)
        now = '2026-12-26T08:39:00Z'
        coverage = dict(contractSha256=digest(self.market), checkedAt=now, complete=True, runId='fixture', outcome='complete')
        artifact = dict(sha256='a'*64)
        snapshot = dict(contractSha256=digest(self.market), sha256='b'*64, allChangedClaimsVerified=True)
        receipt = dict(result='pass', executedTests=1, artifactSha256=artifact['sha256'], appRevision='c'*40,
                       snapshotSha256=snapshot['sha256'], runId='fixture', contractSha256=digest(self.market),
                       coverageSha256=digest(coverage))

        def check(claims):
            snapshot['secCertification'] = dict(required=75, verified=len(claims), drift=0,
                                                runId='fixture', claimKeys=claims)
            return prepare_release(self.market, coverage, snapshot, receipt['appRevision'], artifact, receipt,
                                   None, now, Mock(verify_test_receipt=Mock(return_value=True)))

        self.assertEqual(check(keys)['contractSha256'], digest(self.market))
        for invalid in (keys[:-1], keys + ['varonis.identity'], keys[:-1] + [keys[0]], keys[:-1] + ['varonis.identity']):
            with self.assertRaises(ContractError):
                check(invalid)
