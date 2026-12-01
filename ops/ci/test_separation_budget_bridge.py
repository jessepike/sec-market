"""Retained reviews survive an AI budget change, and nothing else (2026-12-01)."""
import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / 'web/scripts/pipeline'))
from contracts import digest
from separation import bridge, compatible, semantic_context


class BudgetBridgeTests(unittest.TestCase):
    def setUp(self):
        self.current = json.loads((REPO / 'contracts/market.json').read_text())
        self.source = next(s['id'] for s in self.current['sources'] if s.get('registration') == 'verified')
        self.before = copy.deepcopy(self.current)
        self.before['model']['maxCallsPerRun'] = 80
        self.before['model']['maxDocumentsPerRun'] = 40

    def test_d156_budget_change_keeps_retained_reviews(self):
        self.assertNotEqual(digest(self.before), digest(self.current))
        result = bridge(self.before, self.current, self.source)
        self.assertEqual(result['semanticContextSha256'], digest(semantic_context(self.current, self.source)))
        self.assertTrue(compatible(self.before, self.current, self.source))

    def test_actual_contracts_either_side_of_d156_bridge(self):
        try:
            old = json.loads(subprocess.run(['git', '-C', str(REPO), 'show', '4517de5b:contracts/market.json'],
                                            capture_output=True, check=True).stdout)
        except (subprocess.CalledProcessError, FileNotFoundError):
            self.skipTest('pre-D-156 commit not in this clone')
        shared = [s['id'] for s in old['sources'] if any(c['id'] == s['id'] and c == s for c in self.current['sources'])]
        self.assertTrue(shared)
        for source_id in shared:
            self.assertTrue(compatible(old, self.current, source_id), source_id)

    def test_any_other_model_or_policy_change_still_refuses(self):
        changes = []
        changed = copy.deepcopy(self.before); changed['model']['maxDocumentChars'] += 1; changes.append(changed)
        changed = copy.deepcopy(self.before); changed['model']['timeoutSeconds'] += 1; changes.append(changed)
        changed = copy.deepcopy(self.before); changed['model']['provider'] = 'other'; changes.append(changed)
        changed = copy.deepcopy(self.before); changed['model']['newKnob'] = 1; changes.append(changed)
        changed = copy.deepcopy(self.before)
        next(s for s in changed['sources'] if s['id'] == self.source)['url'] += '?x'; changes.append(changed)
        for changed in changes:
            with self.subTest(change=changed['model']):
                with self.assertRaisesRegex(ValueError, 'context differs'):
                    bridge(changed, self.current, self.source)

    def test_appended_supplier_sources_bridge_but_removed_or_reordered_do_not(self):
        source = next(s for s in self.current['sources'] if s['id'] == self.source)
        supplier = next(s for s in self.current['suppliers'] if s['id'] == source['supplierId'])
        appended = copy.deepcopy(self.current)
        next(s for s in appended['suppliers'] if s['id'] == supplier['id'])['sourceIds'].append('added:source')
        self.assertTrue(compatible(self.current, appended, self.source))
        self.assertFalse(compatible(appended, self.current, self.source))  # a removal
        if len(supplier['sourceIds']) > 1:
            reordered = copy.deepcopy(self.current)
            ids = next(s for s in reordered['suppliers'] if s['id'] == supplier['id'])['sourceIds']
            ids.reverse()
            self.assertFalse(compatible(self.current, reordered, self.source))
        renamed = copy.deepcopy(appended)
        next(s for s in renamed['suppliers'] if s['id'] == supplier['id'])['name'] += ' Inc'
        self.assertFalse(compatible(self.current, renamed, self.source))

    def test_equal_budget_digest_is_unchanged(self):
        same = copy.deepcopy(self.current)
        same['version'] = self.current['version']
        self.assertEqual(bridge(same, self.current, self.source)['semanticContextSha256'],
                         digest(semantic_context(self.current, self.source)))


if __name__ == '__main__':
    unittest.main()
