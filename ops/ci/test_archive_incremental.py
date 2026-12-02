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


if __name__ == '__main__':
    unittest.main()
