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


if __name__ == '__main__':
    unittest.main()
