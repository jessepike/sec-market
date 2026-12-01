import os
import unittest
from unittest.mock import patch, MagicMock

import publish


class PublisherBoundaryTests(unittest.TestCase):
    def test_callback_rejects_dispatch_and_busy_collectors_before_writer_queue(self):
        run = {'id': 123, 'repository': {'full_name': 'jessepike/sec-market', 'private': True},
               'path': '.github/workflows/subscription-collector.yml', 'head_branch': 'main',
               'event': 'schedule', 'display_title': 'bounded subscription collector',
               'status': 'completed', 'conclusion': 'success'}
        jobs = {'jobs': [{'name': 'schedule-guard', 'conclusion': 'success'},
                         {'name': 'collect-and-reconcile', 'conclusion': 'success'}]}
        event = {'workflow_run': {'id': 123}}
        api = lambda path: {'workflow_runs': []} if 'workflows/' in path else jobs if path.endswith('/jobs?per_page=20') else run
        self.assertTrue(publish.callback_ready(event, api))
        run['event'] = 'workflow_dispatch'
        self.assertFalse(publish.callback_ready(event, api))
        run['event'] = 'schedule'
        busy_api = lambda path: {'workflow_runs': [{'status': 'queued'}]} if 'workflows/' in path else jobs if path.endswith('/jobs?per_page=20') else run
        self.assertFalse(publish.callback_ready(event, busy_api))

    def test_callback_accepts_outside_timer_dispatch_but_not_plain_dispatch(self):
        run = {'id': 124, 'repository': {'full_name': 'jessepike/sec-market', 'private': True},
               'path': '.github/workflows/subscription-collector.yml', 'head_branch': 'main',
               'event': 'workflow_dispatch', 'display_title': 'daily timer collection',
               'status': 'completed', 'conclusion': 'success'}
        jobs = {'jobs': [{'name': 'collect-and-reconcile', 'conclusion': 'success'}]}
        event = {'workflow_run': {'id': 124}}
        api = lambda path: {'workflow_runs': []} if 'workflows/' in path else jobs if path.endswith('/jobs?per_page=20') else run
        self.assertTrue(publish.callback_ready(event, api))
        run['display_title'] = 'bounded subscription collector'
        self.assertFalse(publish.callback_ready(event, api))

    def test_callback_rejects_backup_timer_that_skipped_collection(self):
        run = {'id': 125, 'repository': {'full_name': 'jessepike/sec-market', 'private': True},
               'path': '.github/workflows/subscription-collector.yml', 'head_branch': 'main',
               'event': 'schedule', 'status': 'completed', 'conclusion': 'success'}
        skipped = {'jobs': [{'name': 'schedule-guard', 'conclusion': 'success'},
                            {'name': 'collect-and-reconcile', 'conclusion': 'skipped'}]}
        event = {'workflow_run': {'id': 125}}
        api = lambda path: {'workflow_runs': []} if 'workflows/' in path else skipped if path.endswith('/jobs?per_page=20') else run
        self.assertFalse(publish.callback_ready(event, api))

    def test_gate_completion_callback_accepts_only_dispatched_main_gate(self):
        run = {'id': 126, 'repository': {'full_name': 'jessepike/sec-market', 'private': True},
               'path': '.github/workflows/market-release-gate.yml', 'head_branch': 'main',
               'event': 'workflow_dispatch', 'status': 'completed', 'conclusion': 'failure'}
        event = {'workflow_run': {'id': 126, 'path': '.github/workflows/market-release-gate.yml'}}
        api = lambda path: run
        # A failed gate still completes the pending release so the refusal is recorded and alerted.
        self.assertTrue(publish.callback_ready(event, api))
        self.assertTrue(publish.gate_callback(event))
        for key, value in (('head_branch', 'preview'), ('event', 'push'), ('status', 'in_progress')):
            changed = dict(run, **{key: value})
            self.assertFalse(publish.callback_ready(event, lambda path: changed), key)
        self.assertFalse(publish.gate_callback({'workflow_run': {'id': 1, 'path': '.github/workflows/subscription-collector.yml'}}))

    def test_initial_hold_finishes_lease_without_auth_or_gate_and_valid_source_continues(self):
        os.environ.update(GITHUB_RUN_ID='123', VERCEL_TOKEN='test-token', GITHUB_EVENT_NAME='schedule')
        for ready in (False, True):
            os.environ['VERCEL_TOKEN'] = 'test-token'
            state, root = MagicMock(), MagicMock()
            with patch.object(publish, 'validate_contract', return_value={'publication': {'enabled': True}}), \
                 patch.object(publish, 'recover'), patch.object(publish.session_runtime, 'git', return_value='a'*40), \
                 patch.object(publish.session_runtime, 'bootstrap'), \
                 patch.object(publish, 'LocalStore', side_effect=[state, root]), \
                 patch.object(publish, 'initial_collection_ready', return_value=ready), \
                 patch.object(publish.session_runtime, 'checkpoint', return_value={'archive': {}}) as checkpoint, \
                 patch.object(publish, 'PublisherAuth') as auth, patch.object(publish, 'release_daily', return_value={'published': True}) as release:
                auth.return_value.__enter__.return_value.cli.return_value = publish.json.dumps({'id': publish.PROJECT_ID, 'accountId': publish.TEAM_ID})
                result = publish.execute('/tmp/fictional-publisher')
                self.assertTrue(checkpoint.call_args.kwargs['finish'])
                if ready:
                    release.assert_called_once()
                    self.assertTrue(result['publication']['published'])
                else:
                    release.assert_not_called()
                    auth.assert_not_called()
                    self.assertEqual(result['reason'], 'WAITING_ACTUAL_SCHEDULED_COLLECTION')
                    self.assertFalse(result['published'])

    def test_only_initial_baseline_requires_verified_scheduled_source(self):
        state = MagicMock()
        with patch.object(publish, 'verified_scheduled_source', return_value=None) as verify:
            state.read.return_value = {'legacyBaseline': True}
            self.assertFalse(publish.initial_collection_ready(state, {}))
            verify.assert_called_once()
            state.read.return_value = {'releaseId': 'daily'}
            self.assertTrue(publish.initial_collection_ready(state, {}))
            self.assertEqual(verify.call_count, 1)
            state.read.return_value = {'legacyBaseline': True}
            verify.return_value = {'githubRunId': 123}
            self.assertFalse(publish.initial_collection_ready(state, {}, upstream_id=124))
            self.assertTrue(publish.initial_collection_ready(state, {}, upstream_id=123))

    def test_failure_receipt_retains_only_fixed_local_error_categories(self):
        self.assertEqual(publish.safe_failure_reason(RuntimeError('VERCEL_PROMOTION_FAILED_USER_LOOKUP')),
                         'VERCEL_PROMOTION_FAILED_USER_LOOKUP')
        self.assertEqual(publish.safe_failure_reason(RuntimeError('remote secret sensitive')),'PUBLISHER_FAILED')
        self.assertEqual(publish.safe_failure_reason(publish.ContractError('Retained context differs')),
                         'ContractError: Retained context differs')
        self.assertEqual(publish.safe_failure_reason(ValueError('remote secret sensitive')), 'PUBLISHER_FAILED')
    def setUp(self):
        self.env = patch.dict(os.environ, {'GITHUB_ACTIONS': 'true', 'GITHUB_REPOSITORY': 'jessepike/sec-market',
                                          'GITHUB_REF': 'refs/heads/main'}, clear=True)
        self.env.start()
        self.addCleanup(self.env.stop)

    def test_preview_cannot_reach_auth_or_archive(self):
        os.environ['GITHUB_REF'] = 'refs/heads/preview'
        with patch.object(publish.session_runtime, 'bootstrap') as bootstrap:
            with self.assertRaisesRegex(ValueError, 'REVIEWED_MAIN_REQUIRED'):
                publish.execute('/tmp/fictional-publisher')
            bootstrap.assert_not_called()

    def test_disabled_cutover_needs_no_secret_and_writes_no_archive(self):
        with patch.object(publish, 'validate_contract', return_value={'publication': {'enabled': False}}), \
             patch.object(publish.session_runtime, 'bootstrap') as bootstrap:
            result = publish.execute('/tmp/fictional-publisher')
        self.assertFalse(result['activated'])
        self.assertFalse(result['published'])
        bootstrap.assert_not_called()

    def test_missing_publisher_credential_fails_before_archive_lease(self):
        with patch.object(publish, 'validate_contract', return_value={'publication': {'enabled': True}}), \
             patch.object(publish.session_runtime, 'bootstrap') as bootstrap:
            with self.assertRaisesRegex(ValueError, 'VERCEL_TOKEN_NOT_CONFIGURED'):
                publish.execute('/tmp/fictional-publisher')
        bootstrap.assert_not_called()
