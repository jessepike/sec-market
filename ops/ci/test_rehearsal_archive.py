import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'web/scripts/pipeline'))
import rehearsal_archive  # noqa: E402
from contract_reuse import newly_refused  # noqa: E402


def git(root, *args):
    return subprocess.run(['git', '-C', str(root), *args], check=True, capture_output=True, text=True).stdout.strip()


class Archive:
    def __init__(self, root):
        self.root = Path(root)
        git(root, 'init', '-q')
        git(root, 'config', 'user.email', 'test@example.invalid')
        git(root, 'config', 'user.name', 'test')

    def commit(self, files, message='retain evidence'):
        for key, value in files.items():
            path = self.root / 'state' / key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(value))
        git(self.root, 'add', '--all')
        git(self.root, 'commit', '-q', '-m', message)
        return git(self.root, 'rev-parse', 'HEAD')


class RehearsalArchiveTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.archive = Archive(self.tmp.name)
        self.archive.commit({'runs/a/plan.json': {'runId': 'a'}})
        self.archive.commit({'observations/1.json': {'fetchedAt': 1}})
        self.good = self.archive.commit({'heads/latest-run.json': {'runId': 'a'}})

    def tearDown(self):
        self.tmp.cleanup()

    def test_head_after_good_collection_is_kept(self):
        after = self.archive.commit({'heads/release.json': {'seq': 1}})
        self.assertEqual(rehearsal_archive.good_commit(self.tmp.name), (None, 'HEAD_IS_NEWEST_GOOD_COLLECTION'))
        self.assertEqual(rehearsal_archive.main(self.tmp.name)['rehearsalCommit'], after)

    def test_failed_collection_is_set_aside(self):
        lease = self.archive.commit({'heads/cloud-lease.json': {'run': 'b'}})
        self.archive.commit({'runs/b/plan.json': {'runId': 'b'}, 'observations/2.json': {'fetchedAt': 2}})
        self.archive.commit({'heads/download-x.json': {'fetchedAt': 3}})
        result = rehearsal_archive.main(self.tmp.name)
        self.assertEqual(result['reason'], 'LATER_RUN_SET_ASIDE')
        self.assertEqual(result['rehearsalCommit'], lease)
        self.assertEqual(git(self.tmp.name, 'rev-parse', 'HEAD'), lease)
        self.assertFalse((Path(self.tmp.name) / 'state/observations/2.json').exists())
        self.assertTrue((Path(self.tmp.name) / 'state/heads/latest-run.json').exists())

    def test_two_failed_attempts_step_back_to_before_the_first(self):
        self.archive.commit({'runs/b/plan.json': {'runId': 'b'}})
        self.archive.commit({'runs/c/plan.json': {'runId': 'c'}})
        commit, reason = rehearsal_archive.good_commit(self.tmp.name)
        self.assertEqual((commit, reason), (self.good, 'LATER_RUN_SET_ASIDE'))

    def test_shallow_history_that_hides_the_receipt_keeps_head(self):
        self.archive.commit({'runs/b/plan.json': {'runId': 'b'}})
        with tempfile.TemporaryDirectory() as clone:
            subprocess.run(['git', 'clone', '-q', '--depth', '1', 'file://' + self.tmp.name, clone], check=True)
            self.assertEqual(rehearsal_archive.good_commit(clone), (None, 'ARCHIVE_HISTORY_TOO_SHORT'))


def contract(budget=80, sources=('s1', 's2'), rule='r1'):
    return {'policy': {'model': {'maxCallsPerRun': budget, 'name': 'm'}, 'rule': rule},
            'suppliers': [{'id': 'acme', 'sourceIds': list(sources)}],
            'sources': [{'id': sid, 'supplierId': 'acme', 'url': 'https://example.com/' + sid} for sid in sources]}


class ContractReuseTests(unittest.TestCase):
    def check(self, archived, base, candidate, refused):
        import contract_reuse
        original = contract_reuse._refused
        contract_reuse._refused = refused
        try:
            with tempfile.TemporaryDirectory() as tmp:
                for index, item in enumerate(archived):
                    (Path(tmp) / f'{index}.json').write_text(json.dumps(item))
                return newly_refused(tmp, base, candidate)
        finally:
            contract_reuse._refused = original

    def test_same_contract_is_not_checked(self):
        self.assertEqual(self.check([contract()], contract(), contract(), lambda o, c: {'s1'}), {})

    def test_only_new_refusals_fail(self):
        base, candidate = contract(), contract(rule='r2')
        refused = lambda original, current: {'s1'} if current is base else {'s1', 's2'}
        result = self.check([contract()], base, candidate, refused)
        self.assertEqual(list(result.values()), [['s2']])

    def test_refusals_already_present_are_not_regressions(self):
        base, candidate = contract(), contract(rule='r2')
        self.assertEqual(self.check([contract()], base, candidate, lambda o, c: {'s1'}), {})


if __name__ == '__main__':
    unittest.main()
