import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'web/scripts/pipeline'))
import archive  # noqa: E402
from archive import GitArchive  # noqa: E402
from contracts import digest  # noqa: E402
from storage import LocalStore  # noqa: E402


class IncrementalArchiveTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        base = Path(self.tmp.name)
        self.remote = base / 'remote.git'
        subprocess.run(['git', 'init', '-q', '--bare', str(self.remote)], check=True)
        self.base = base
        archive._SEEN.clear()

    def tearDown(self):
        self.tmp.cleanup()

    def seed(self, n=20):
        state = LocalStore(self.base / 'seed-state')
        for i in range(n):
            state.put(f'body {i}'.encode())
        state.write_once('heads/latest-run.json', {'runId': 'a'})
        GitArchive(self.base / 'seed-mirror', str(self.remote)).push(state)

    def restored(self, name='run'):
        mirror = GitArchive(self.base / name / 'archive', str(self.remote))
        mirror.restore(self.base / name / 'state')
        return mirror, LocalStore(self.base / name / 'state')

    def reads(self, action):
        calls = []
        original = Path.read_bytes

        def counting(path):
            calls.append(str(path))
            return original(path)
        with mock.patch.object(Path, 'read_bytes', counting):
            action()
        return [c for c in calls if '/state/' in c]

    def test_second_push_reads_only_new_files(self):
        self.seed()
        mirror, store = self.restored()
        store.put(b'new evidence')
        first = self.reads(lambda: mirror.push(store))
        self.assertEqual(len([c for c in first if c.endswith(digest(b'new evidence'))]), 1)
        store.put(b'newer evidence')
        second = self.reads(lambda: mirror.push(store))
        # Only the newest object is read; nothing pushed before is read again.
        self.assertEqual(sorted({Path(c).name for c in second}), [digest(b'newer evidence')])

    def test_pushed_archive_restores_byte_for_byte(self):
        self.seed()
        mirror, store = self.restored()
        store.put(b'kept')
        mirror.push(store)
        archive._SEEN.clear()
        _, again = self.restored('second')
        self.assertEqual(again.get({'key': 'objects/' + digest(b'kept'), 'sha256': digest(b'kept'), 'bytes': 4}), b'kept')
        GitArchive.verify(self.base / 'second' / 'archive')

    def test_bytes_changed_in_place_are_still_caught(self):
        self.seed()
        mirror, store = self.restored()
        mirror.push(store)
        target = next((self.base / 'run' / 'archive' / 'state' / 'objects').iterdir())
        time.sleep(0.01)
        with open(target, 'r+b') as handle:  # an in-place write: same inode, new mtime
            handle.write(b'X')
        with self.assertRaises(Exception):
            GitArchive.verify(self.base / 'run' / 'archive')




class PushRetryTests(unittest.TestCase):
    def archive(self, results):
        arch = GitArchive.__new__(GitArchive)
        arch.remote_ref = 'refs/archive/market-evidence'
        calls = iter(results)
        def git(*args, check=True):
            item = next(calls)
            if isinstance(item, Exception):
                raise item
            return subprocess.CompletedProcess(args, item[0], b'', item[1])
        arch._git = git
        return arch

    def test_transport_failure_is_retried_and_rejection_is_not(self):
        waits = []
        arch = self.archive([(128, b'fatal: the remote end hung up unexpectedly'),
                             subprocess.TimeoutExpired('git', 1200), (0, b'')])
        self.assertEqual(arch._push_with_retry(sleep=waits.append).returncode, 0)
        self.assertEqual(waits, [20, 60])
        waits.clear()
        arch = self.archive([(1, b' ! [rejected] HEAD -> refs/archive/market-evidence (fetch first)')])
        self.assertEqual(arch._push_with_retry(sleep=waits.append).returncode, 1)
        self.assertEqual(waits, [])
        arch = self.archive([(128, b'error')] * 3)
        self.assertEqual(arch._push_with_retry(sleep=waits.append).returncode, 128)
        self.assertEqual(waits, [20, 60])



class ManifestPartsTests(unittest.TestCase):
    def test_large_manifest_is_split_and_reads_back_as_the_same_logical_manifest(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            files = [{'key': f'state/objects/{i:064x}', 'sha256': f'{i:064x}', 'bytes': i} for i in range(500)]
            manifest = {'schemaVersion': 1, 'files': files}
            archive.write_manifest(root, manifest, part_bytes=10_000)
            self.assertGreater(len(list((root / archive.MANIFEST_PARTS_DIR).iterdir())), 2)
            self.assertLess((root / 'archive-manifest.json').stat().st_size, 10_000)
            self.assertEqual(digest(archive.read_manifest(root)), digest(manifest))
            # Shrinking back to one file removes the parts.
            small = {'schemaVersion': 1, 'files': files[:3]}
            archive.write_manifest(root, small, part_bytes=10_000)
            self.assertFalse((root / archive.MANIFEST_PARTS_DIR).exists())
            self.assertEqual(archive.read_manifest(root), small)
            # A changed part is refused.
            archive.write_manifest(root, manifest, part_bytes=10_000)
            part = root / archive.MANIFEST_PARTS_DIR / '0001.json'
            part.write_bytes(part.read_bytes().replace(b'"bytes":1', b'"bytes":9', 1))
            with self.assertRaises(Exception):
                archive.read_manifest(root)

    def test_push_and_restore_round_trip_with_parts(self):
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(archive, 'MANIFEST_PART_BYTES', 2_000):
            base = Path(tmp)
            remote = base / 'remote.git'
            subprocess.run(['git', 'init', '-q', '--bare', str(remote)], check=True)
            state = LocalStore(base / 'state')
            for i in range(40):
                state.put(f'evidence {i}'.encode())
            pushed = GitArchive(base / 'mirror', str(remote)).push(state)
            self.assertTrue((base / 'mirror' / archive.MANIFEST_PARTS_DIR).exists())
            restored = GitArchive(base / 'mirror2', str(remote)).restore(base / 'restored')
            self.assertEqual(restored['manifestSha256'], pushed['manifestSha256'])
            self.assertEqual(restored['files'], pushed['files'])

if __name__ == '__main__':
    unittest.main()
