"""The archive skips work only for bytes this process has already read and hashed."""
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'web/scripts/pipeline'))
import archive as archive_module
from archive import GitArchive, _Verified
from contracts import ContractError
from storage import LocalStore


def settle(root):
    """Make every file look old enough to be remembered."""
    then = time.time() - 60
    for path in Path(root).rglob('*'):
        if path.is_file() and '.git' not in path.parts:
            os.utime(path, (then, then))


class ArchiveSpeedTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name).resolve()
        self.remote = self.base / 'remote.git'
        subprocess.run(['git', 'init', '-q', '--bare', str(self.remote)], check=True)
        patcher = patch.object(archive_module, 'VERIFIED', _Verified())
        patcher.start()
        self.addCleanup(patcher.stop)
        self.live = LocalStore(self.base / 'live')
        self.refs = [self.live.put(b'page %d' % i * 50) for i in range(20)]
        self.live.compare_and_swap('latest-run', None, {'run': 1})
        GitArchive(self.base / 'seed', str(self.remote)).push(self.live)

    def restored(self):
        mirror = GitArchive(self.base / 'mirror', str(self.remote))
        # Files are checked out with current mtimes; age them before the restore hashes them.
        original = mirror._open
        def opened():
            commit = original()
            settle(mirror.root)
            return commit
        with patch.object(mirror, '_open', opened):
            receipt = mirror.restore(self.base / 'state')
        return mirror, LocalStore(self.base / 'state'), receipt

    def reads(self):
        count, read = [], Path.read_bytes
        def counting(path):
            if '/objects/' in str(path):
                count.append(path)
            return read(path)
        return count, patch.object(Path, 'read_bytes', counting)

    def test_a_push_after_a_restore_reads_no_unchanged_page_and_gives_the_same_manifest(self):
        mirror, state, receipt = self.restored()
        state.compare_and_swap('latest-run', {'run': 1}, {'run': 2})
        new = state.put(b'a new page')
        count, counting = self.reads()
        with counting:
            pushed = mirror.push(state, expected_commit=receipt['commit'])
        self.assertEqual({p.name for p in count}, {new['sha256']})
        # A process that has read nothing agrees with every byte of the result.
        with patch.object(archive_module, 'VERIFIED', _Verified()):
            manifest = GitArchive.verify(mirror.root, pushed['manifestSha256'])
            fresh = GitArchive(self.base / 'fresh', str(self.remote)).restore(self.base / 'fresh-state')
        self.assertEqual(fresh['manifestSha256'], pushed['manifestSha256'])
        self.assertEqual(len(manifest['files']), 22)
        self.assertEqual(LocalStore(self.base / 'fresh-state').read('heads/latest-run.json'), {'run': 2})

    def test_a_page_changed_after_it_was_hashed_is_still_refused(self):
        mirror, state, receipt = self.restored()
        path = state.root / self.refs[3]['key']
        body = path.read_bytes()
        path.write_bytes(b'x' * len(body))  # same inode, same size, shared with the mirror
        with self.assertRaises(ContractError):
            mirror.push(state, expected_commit=receipt['commit'])

    def test_a_replaced_immutable_file_is_still_refused(self):
        mirror, state, receipt = self.restored()
        path = state.root / self.refs[3]['key']
        body = path.read_bytes()
        path.unlink()
        path.write_bytes(b'y' * len(body))
        with self.assertRaises(ContractError):
            mirror.push(state, expected_commit=receipt['commit'])

    def test_verify_reads_every_byte_by_default(self):
        mirror, _, _ = self.restored()
        count, counting = self.reads()
        with counting:
            GitArchive.verify(mirror.root)
        self.assertEqual(len(count), 20)

    def test_a_file_written_just_before_it_was_hashed_is_not_remembered(self):
        path = self.base / 'fresh-file'
        path.write_bytes(b'one')
        cache = _Verified()
        cache.hash(path)
        self.assertEqual(cache.known, {})

    def test_pushes_continue_from_a_shallow_mirror_and_keep_the_history(self):
        mirror, state, receipt = self.restored()
        for run in (1, 2, 3):
            state.compare_and_swap('latest-run', {'run': run}, {'run': run + 1})
            receipt = mirror.push(state, expected_commit=receipt['commit'])
        log = subprocess.run(['git', '-C', str(self.remote), 'rev-list', '--count', mirror.remote_ref],
                             capture_output=True, text=True, check=True).stdout.strip()
        self.assertEqual(log, '4')

    def test_git_does_not_rehash_linked_files(self):
        mirror, _, _ = self.restored()
        self.assertEqual(mirror._git('config', '--get', 'core.trustctime').stdout.decode().strip(), 'false')


if __name__ == '__main__':
    unittest.main()
