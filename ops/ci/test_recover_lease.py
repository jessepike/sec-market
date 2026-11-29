import tempfile
import unittest

from recover_lease import release_terminated
from storage import LocalStore


class AbandonedLeaseTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.store = LocalStore(self.temp.name)
        self.lease = {'sessionId': 'github-123-1', 'expiresAt': '2026-10-23T07:01:00Z'}
        self.store.compare_and_swap('cloud-lease', None, self.lease)
        self.budget = {'calls': 80, 'documents': 40, 'fetches': 5000}
        self.store.compare_and_swap('budget-2026-10-23', None, self.budget)

    def run_info(self, status='completed', conclusion='cancelled'):
        return {'id': 123, 'run_attempt': 1, 'repository': {'full_name': 'jessepike/sec-market'},
                'status': status, 'conclusion': conclusion}

    def test_cancelled_runner_releases_only_lease_retaining_full_unknown_capacity(self):
        before = (self.store.root / 'heads/budget-2026-10-23.json').read_bytes()
        result = release_terminated(self.store, lambda _: self.run_info())
        self.assertTrue(result['recovered'])
        self.assertTrue(result['lease']['recovery']['unknownCapacityRetained'])
        self.assertEqual((self.store.root / 'heads/budget-2026-10-23.json').read_bytes(), before)

    def test_running_owner_cannot_be_recovered_even_if_expiry_looks_old(self):
        with self.assertRaisesRegex(ValueError, 'LEASE_OWNER_STILL_RUNNING'):
            release_terminated(self.store, lambda _: self.run_info('in_progress', None))
        self.assertEqual(self.store.read('heads/cloud-lease.json'), self.lease)

    def test_other_repository_receipt_cannot_release_lease(self):
        run = self.run_info()
        run['repository']['full_name'] = 'attacker/other'
        with self.assertRaisesRegex(ValueError, 'LEASE_RECOVERY_RUN_IDENTITY_DIFFERS'):
            release_terminated(self.store, lambda _: run)

    def test_newer_still_running_rerun_cannot_release_old_lease(self):
        run = self.run_info('in_progress', None)
        run['run_attempt'] = 2
        with self.assertRaisesRegex(ValueError, 'LEASE_OWNER_STILL_RUNNING'):
            release_terminated(self.store, lambda _: run)


class LeasePeekTests(unittest.TestCase):
    """recover() reads only the lease file unless an unreleased lease needs the full restore."""

    def setUp(self):
        import subprocess
        from pathlib import Path
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.remote = self.base / 'evidence.git'
        subprocess.run(['git', 'init', '--bare', str(self.remote)], check=True, capture_output=True)

    def publish(self, lease, name):
        from archive import GitArchive
        source = LocalStore(self.base / ('source-' + name))
        source.compare_and_swap('budget-2026-11-29', None, {'calls': 3})
        if lease is not None:
            source.compare_and_swap('cloud-lease', None, lease)
        return GitArchive(self.base / ('mirror-' + name), str(self.remote)).push(source)

    def test_peek_reads_one_file_and_reports_missing_files_and_archives(self):
        from archive import GitArchive
        self.assertEqual(GitArchive(self.base / 'empty-peek', str(self.remote)).peek('state/heads/cloud-lease.json'), (None, None))
        self.publish({'sessionId': 'github-1-1', 'releasedAt': '2026-11-29T07:04:31Z'}, 'one')
        commit, body = GitArchive(self.base / 'peek', str(self.remote)).peek('state/heads/cloud-lease.json')
        self.assertRegex(commit, '^[a-f0-9]{40}$')
        self.assertEqual(__import__('json').loads(body)['releasedAt'], '2026-11-29T07:04:31Z')
        self.assertEqual(GitArchive(self.base / 'peek-two', str(self.remote)).peek('state/heads/absent.json')[1], None)
        with self.assertRaisesRegex(ValueError, 'escapes'):
            GitArchive(self.base / 'peek-three', str(self.remote)).peek('state/../secret')

    def test_released_lease_skips_the_full_restore(self):
        import recover_lease
        self.publish({'sessionId': 'github-1-1', 'releasedAt': '2026-11-29T07:04:31Z'}, 'one')
        root = self.base / 'run' / 'abandoned-lease-recovery'
        self.assertEqual(recover_lease.recover(root, str(self.remote)), {'recovered': False, 'reason': 'NO_ACTIVE_LEASE'})
        self.assertFalse((root / 'state').exists())
        self.assertFalse((root / 'archive').exists())

    def test_unreleased_lease_still_takes_the_verified_restore_and_push(self):
        from unittest.mock import patch
        from archive import GitArchive
        import recover_lease
        self.publish({'sessionId': 'github-123-1', 'expiresAt': '2026-11-29T07:00:00Z'}, 'one')
        finished = {'id': 123, 'run_attempt': 1, 'repository': {'full_name': 'jessepike/sec-market'},
                    'status': 'completed', 'conclusion': 'cancelled'}
        original = recover_lease.release_terminated
        with patch.object(recover_lease, 'release_terminated', lambda store: original(store, lambda _: finished)):
            result = recover_lease.recover(self.base / 'run' / 'abandoned-lease-recovery', str(self.remote))
        self.assertTrue(result['recovered'])
        self.assertIn('archive', result)
        _, body = GitArchive(self.base / 'after', str(self.remote)).peek('state/heads/cloud-lease.json')
        self.assertIn('releasedAt', __import__('json').loads(body))

    def test_missing_archive_still_fails_closed(self):
        import recover_lease
        with self.assertRaisesRegex(ValueError, 'No remote archive exists'):
            recover_lease.recover(self.base / 'run' / 'abandoned-lease-recovery', str(self.remote))
