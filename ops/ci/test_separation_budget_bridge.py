"""Retained reviews survive an AI budget change, and nothing else (2026-12-01)."""
import copy
import json
import subprocess
import sys
import unittest
import unittest.mock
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

    def test_contracts_collected_before_the_change_keep_the_exact_comparison(self):
        # Archived receipts were judged with the exact comparison; replaying them
        # with the looser one changed their partitions (rehearsal 46761500328).
        import separation
        later = copy.deepcopy(self.current)
        later['model']['maxCallsPerRun'] = 320
        with unittest.mock.patch.object(separation, 'STRICT_BRIDGE_CONTRACTS', frozenset({digest(later)})):
            with self.assertRaisesRegex(ValueError, 'context differs'):
                bridge(self.current, later, self.source)
        self.assertTrue(compatible(self.current, later, self.source))

    def test_current_contract_is_not_strict(self):
        import separation
        self.assertNotIn(digest(self.current), separation.STRICT_BRIDGE_CONTRACTS)
        self.assertIn('29fd9835a46898610b58855f21c0b567afb7c2b0dc08fcdd3277115ef112b04f', separation.STRICT_BRIDGE_CONTRACTS)

    def test_equal_budget_digest_is_unchanged(self):
        same = copy.deepcopy(self.current)
        same['version'] = self.current['version']
        self.assertEqual(bridge(same, self.current, self.source)['semanticContextSha256'],
                         digest(semantic_context(self.current, self.source)))


if __name__ == '__main__':
    unittest.main()


class RssDateBridgeTests(unittest.TestCase):
    """D-158: adding the RSS date mode keeps a source's retained reviews; nothing else on it does."""
    def setUp(self):
        self.current = json.loads((REPO / 'contracts/market.json').read_text())
        self.rss = [s['id'] for s in self.current['sources'] if s['kind'] == 'rss']
        self.undated = copy.deepcopy(self.current)
        for source in self.undated['sources']:
            source.pop('rssDates', None)

    def test_every_rss_source_carries_the_mode(self):
        self.assertEqual(len(self.rss), 20)  # 19 at D-167, plus snyk:official:3 (D-171)
        for source in self.current['sources']:
            self.assertEqual(source.get('rssDates'), 'rss-pubdate-v1' if source['kind'] == 'rss' else None, source['id'])

    def test_retained_reviews_bridge_across_the_mode(self):
        for source_id in self.rss:
            self.assertTrue(compatible(self.undated, self.current, source_id), source_id)

    def test_actual_contracts_either_side_of_d158_bridge(self):
        try:
            old = json.loads(subprocess.run(['git', '-C', str(REPO), 'show', '5c5c4618:contracts/market.json'],
                                            capture_output=True, check=True).stdout)
        except (subprocess.CalledProcessError, FileNotFoundError):
            self.skipTest('pre-D-158 commit not in this clone')
        self.assertEqual(digest(old), '9c7cbfae62d33ca8af490c83861fb4fa4a0ab15c568ed2a6f9ae5078d4f0d41c')
        for source in old['sources']:
            self.assertTrue(compatible(old, self.current, source['id']), source['id'])

    def test_any_other_change_to_an_rss_source_still_refuses(self):
        changed = copy.deepcopy(self.current)
        next(s for s in changed['sources'] if s['id'] == self.rss[0])['maxPages'] += 1
        with self.assertRaisesRegex(ValueError, 'context differs'):
            bridge(self.undated, changed, self.rss[0])
