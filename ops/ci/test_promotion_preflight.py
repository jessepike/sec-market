import os
import unittest
from unittest.mock import patch

import promotion_preflight as p

CODE, CONTRACT, DOCS = ['web/scripts/x.py'], ['contracts/market.json'], ['docs/a.md']
DATA = ['web/src/data/generated/dailyMarket.json', 'web/src/data/funding/feed.json']
R = 'market-gate-rehearsal.yml'
OK, CUT, BAD, RUNNING = ('completed', 'success'), ('completed', 'cancelled'), ('completed', 'failure'), ('in_progress', None)


class PromotionPreflightTests(unittest.TestCase):
    def test_nov_30_is_refused(self):
        # e9aef63 (funding data) on 8e24920 (contract), whose rehearsal was cut off.
        commits = [('e9aef63', DATA), ('71129b6', DOCS), ('8e24920', CONTRACT), ('71a029f', CONTRACT)]
        self.assertIn('cancelled', p.verdict(R, commits, {'8e24920': [CUT], '71a029f': [CUT], '1c4e35c': [OK]}))

    def test_green_on_the_newest_code_commit_passes_under_data_and_docs_commits(self):
        self.assertIsNone(p.verdict(R, [('c', DATA), ('b', DOCS), ('a', CODE)], {'a': [OK]}))

    def test_older_green_does_not_cover_newer_code(self):
        self.assertIn('no run', p.verdict(R, [('b', CODE), ('a', CODE)], {'a': [OK]}))

    def test_one_run_on_the_tip_of_a_push_covers_the_commits_under_it(self):
        self.assertIsNone(p.verdict('web.yml', [('b', DOCS), ('a', CODE)], {'b': [OK]}))

    def test_failed_and_running_are_refused_and_the_newest_run_decides(self):
        self.assertIn('failure', p.verdict(R, [('a', CODE)], {'a': [BAD, OK]}))
        self.assertIn('running', p.verdict(R, [('a', CODE)], {'a': [RUNNING]}))
        self.assertIsNone(p.verdict(R, [('a', CODE)], {'a': [OK, CUT]}))

    def test_paths_outside_a_workflow_need_no_run_of_it(self):
        self.assertIsNone(p.verdict(R, [('a', ['ops/timer/lib/core.js'])], {}))
        self.assertIsNotNone(p.verdict('web.yml', [('a', ['ops/timer/lib/core.js'])], {}))
        self.assertIsNone(p.verdict('web.yml', [('a', DATA), ('b', DOCS)], {}))

    def run_main(self, words=None, runs=None, error=None):
        with patch.object(p, 'commits_between', return_value=[('a' * 40, CODE)]), \
                patch.object(p, 'runs_for', side_effect=error or (lambda w: runs or {})), \
                patch.dict(os.environ, {'PROMOTE_OVER_RED': words or ''}):
            return p.main(['a' * 40])

    def test_refuses_unless_the_owner_said_so(self):
        self.assertEqual(self.run_main(), 1)
        self.assertEqual(self.run_main(words='1'), 1)
        self.assertEqual(self.run_main(words='promote preview 6378e322 to main'), 0)
        self.assertEqual(self.run_main(runs={'a' * 40: [OK]}), 0)

    def test_unreadable_checks_are_refused(self):
        self.assertEqual(self.run_main(error=OSError('no gh')), 1)

    def test_path_filters_match_the_workflows(self):
        from pathlib import Path
        root = Path(__file__).resolve().parents[2] / '.github/workflows'
        for name, patterns in p.CHECKS.items():
            text = (root / name).read_text()
            for pattern in patterns:
                self.assertIn("'" + (pattern if pattern.startswith('.github') else pattern + '*') + "'", text)


if __name__ == '__main__':
    unittest.main()
