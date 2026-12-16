import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from collect import BoundedPipeline, escrow_budgets, session_runtime, execution_outcome, exit_code, archive_collection_result
from storage import LocalStore


class CollectionDurabilityTests(unittest.TestCase):
    def test_timer_receipt_binds_actual_identity_policy_and_coverage_without_secrets(self):
        result = {'githubRunId': '123', 'githubEventName': 'schedule', 'githubRef': 'refs/heads/main',
                  'appRevision': 'a'*40, 'runId': 'real-collection', 'successfulTasks': 244,
                  'requiredTasks': 557, 'complete': False, **execution_outcome(False),
                  'unexpectedSecret': 'must not survive'}
        retained = archive_collection_result(self.state, result, self.contract, '2')
        self.assertEqual(self.state.read('ci/collection-runs/123-2.json'), retained)
        self.assertEqual(retained['githubEventName'], 'schedule')
        self.assertEqual(retained['githubRunAttempt'], 2)
        self.assertFalse(retained['complete'])
        self.assertNotIn('unexpectedSecret', retained)
        from contracts import digest
        self.assertEqual(retained['contractSha256'], digest(self.contract))
        with self.assertRaisesRegex(ValueError, 'Immutable object collision'):
            archive_collection_result(self.state, {**result, 'runId': 'different'}, self.contract, '2')

    def test_completed_partial_execution_is_success_without_upgrading_coverage(self):
        receipt = {'complete': False, **execution_outcome(False)}
        self.assertFalse(receipt['complete'])
        self.assertEqual(receipt['outcome'], 'completed_with_gaps')
        self.assertEqual(exit_code(receipt), 0)

    def test_completed_full_execution_keeps_explicit_coverage_outcome(self):
        self.assertEqual(execution_outcome(True), {'executionCompleted': True, 'outcome': 'completed_complete'})

    def test_cancelled_execution_fails_even_with_complete_coverage(self):
        receipt = {'complete': True, **execution_outcome(True, cancelled=True)}
        self.assertEqual(receipt['outcome'], 'cancelled')
        self.assertEqual(exit_code(receipt), 2)

    def test_setup_failure_or_legacy_coverage_cannot_claim_completed_execution(self):
        self.assertEqual(exit_code({'complete': False, 'reason': 'RUNNER_SETUP_NOT_COMPLETED'}), 2)
        self.assertEqual(exit_code({'complete': True}), 2)

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.state = LocalStore(self.root / 'state')
        self.contract = {'sources': [], 'suppliers': [], 'model': {'maxCallsPerRun': 8, 'maxDocumentsPerRun': 4},
                         'schedule': {'maxFetchesPerRun': 10}}

    def test_exhausted_outer_deadline_does_not_consume_daily_capacity(self):
        with patch('collect.time.monotonic', return_value=10):
            worker = BoundedPipeline(self.contract, self.state, None, maximum_seconds=60)
        worker.budget_name = 'budget-2026-10-21'
        with patch('collect.time.monotonic', return_value=70):
            with self.assertRaisesRegex(ValueError, 'CI_COLLECTION_TIME_BUDGET_EXHAUSTED'):
                worker._reserve('calls', 8)
        self.assertIsNone(self.state.read('heads/budget-2026-10-21.json'))

    def test_cancellation_stops_new_work_without_refunding_usage(self):
        worker = BoundedPipeline(self.contract, self.state, None, maximum_seconds=60)
        worker.budget_name = 'budget-2026-10-23'
        prior = {'calls': 80, 'documents': 40, 'fetches': 5000}
        self.state.compare_and_swap(worker.budget_name, None, prior)
        worker.stop()
        with self.assertRaisesRegex(ValueError, 'CI_COLLECTION_TIME_BUDGET_EXHAUSTED'):
            worker._reserve('calls', 80)
        self.assertEqual(self.state.read('heads/budget-2026-10-23.json'), prior)

    def test_remote_ceiling_precedes_local_spending_and_preserves_prior_usage(self):
        prior = {'calls': 3, 'documents': 2, 'fetches': 5}
        self.state.compare_and_swap('budget-2026-10-21', None, prior)
        acknowledged = []
        with patch.object(session_runtime, 'checkpoint', side_effect=lambda *_a, **_k: acknowledged.append(self.state.read('heads/budget-2026-10-21.json'))):
            escrow_budgets(self.root, self.state, {'sessionId': 'fictional-run'}, self.contract, '2026-10-21T12:00:00Z')
        self.assertEqual(acknowledged, [{'calls': 8, 'documents': 4, 'fetches': 10}])
        self.assertEqual(self.state.read('heads/budget-2026-10-21.json'), prior)

    def test_failed_remote_reservation_never_refunds_capacity(self):
        with patch.object(session_runtime, 'checkpoint', side_effect=RuntimeError('remote unavailable')):
            with self.assertRaisesRegex(RuntimeError, 'remote unavailable'):
                escrow_budgets(self.root, self.state, {'sessionId': 'fictional-run'}, self.contract, '2026-10-21T12:00:00Z')
        self.assertEqual(self.state.read('heads/budget-2026-10-21.json'), {'calls': 8, 'documents': 4, 'fetches': 10})


if __name__ == '__main__':
    unittest.main()


class StepBudgetTests(unittest.TestCase):
    """Collection gives way to the closing work so the job finishes inside its limit."""
    def test_full_budget_when_restore_is_quick(self):
        from collect import collection_seconds
        self.assertEqual(collection_seconds(1200, 0, 240), 1200)
        self.assertEqual(collection_seconds(600, 0, 60), 600)

    def test_slow_restore_shortens_collection(self):
        from collect import collection_seconds, STEP_SECONDS, POST_COLLECTION_RESERVE_SECONDS
        left = collection_seconds(1200, 0, 2800)
        self.assertEqual(left, STEP_SECONDS - 2800 - POST_COLLECTION_RESERVE_SECONDS)
        self.assertLess(left, 1200)

    def test_dec_15_timings_finish_inside_the_step(self):
        # Dec 15: restore 980 s, overrun 1077 s, closing work about 3070 s; the job was
        # cancelled. With Dec 12's 1459 s overrun the same run must still end in time.
        from collect import collection_seconds, STEP_SECONDS
        left = collection_seconds(2100, 0, 980)
        self.assertGreaterEqual(left, 300)
        self.assertLessEqual(980 + left + 1459 + 3070, STEP_SECONDS)

    def test_step_and_measured_closing_work_fit_the_job_limit(self):
        # Measured worst case after the budget (Dec 12 to 15): 1459 s in-flight overrun plus
        # about 3070 s closing work, and about 390 s of job setup before the step.
        import re
        from collect import STEP_SECONDS, POST_COLLECTION_RESERVE_SECONDS
        workflow = (Path(__file__).resolve().parents[2] / '.github/workflows/subscription-collector.yml').read_text()
        job = workflow.split('collect-and-reconcile:', 1)[1]
        minutes = int(re.search(r'timeout-minutes: (\d+)', job).group(1))
        self.assertLessEqual(minutes, 150)  # D-151 cap on collector job limits, raised by D-169
        self.assertLessEqual(STEP_SECONDS + 390 + 180, minutes * 60)  # setup and cleanup outside the step
        self.assertGreaterEqual(POST_COLLECTION_RESERVE_SECONDS, 1459 + 3070)

    def test_no_collection_when_too_little_time_is_left(self):
        from collect import collection_seconds, STEP_SECONDS, POST_COLLECTION_RESERVE_SECONDS
        with self.assertRaisesRegex(ValueError, 'CI_STEP_TIME_EXHAUSTED_BEFORE_COLLECTION'):
            collection_seconds(1200, 0, STEP_SECONDS - POST_COLLECTION_RESERVE_SECONDS - 299)


class FailureReasonTests(unittest.TestCase):
    """A failed run names its own check, never outside text (2026-11-30)."""

    def test_project_checks_name_their_fixed_reason(self):
        from collect import failure_reason
        from contracts import require
        with self.assertRaises(Exception) as caught:
            require(False, 'CI summary differs from archived evidence')
        self.assertEqual(failure_reason(caught.exception), 'ContractError: CI summary differs from archived evidence')

    def test_other_errors_keep_only_their_type(self):
        from collect import failure_reason
        self.assertEqual(failure_reason(ValueError('https://example.invalid/page?token=abc')), 'ValueError')
        self.assertEqual(failure_reason(KeyError('body text')), 'KeyError')
        self.assertEqual(failure_reason(RuntimeError('CHATGPT_SIGN_IN_AGAIN')), 'CHATGPT_SIGN_IN_AGAIN')

    def test_reason_is_bounded(self):
        from collect import failure_reason
        from contracts import ContractError
        self.assertEqual(len(failure_reason(ContractError('X' * 500))), len('ContractError: ') + 160)


class CollectionWindowTests(unittest.TestCase):
    """The workflow's --maximum-seconds must pass execute()'s own guard (D-156)."""

    def workflow_seconds(self):
        import re
        workflow = (Path(__file__).resolve().parents[2] / '.github/workflows/subscription-collector.yml').read_text()
        job = workflow.split('collect-and-reconcile:', 1)[1]
        return [int(value) for value in re.findall(r'collect\.py [^\n]*--maximum-seconds (\d+)', job)]

    def test_every_collector_invocation_fits_the_guard(self):
        from collect import MAXIMUM_COLLECTION_SECONDS
        values = self.workflow_seconds()
        self.assertTrue(values)
        for value in values:
            self.assertGreaterEqual(value, 60)
            self.assertLessEqual(value, MAXIMUM_COLLECTION_SECONDS)

    def test_guard_accepts_the_scheduled_window_and_refuses_more(self):
        import collect
        scheduled = max(self.workflow_seconds())
        env = {'GITHUB_ACTIONS': 'true', 'GITHUB_REPOSITORY': collect.PROJECT}
        with patch.dict('os.environ', env), patch.object(collect.time, 'monotonic', side_effect=RuntimeError('PAST_GUARD')):
            with self.assertRaisesRegex(RuntimeError, 'PAST_GUARD'):
                collect.execute('/nonexistent', scheduled)
            with self.assertRaisesRegex(ValueError, 'thirty-five minutes'):
                collect.execute('/nonexistent', collect.MAXIMUM_COLLECTION_SECONDS + 1)

    def test_the_closing_reserve_comes_before_the_window(self):
        from collect import collection_seconds, MAXIMUM_COLLECTION_SECONDS, STEP_SECONDS, POST_COLLECTION_RESERVE_SECONDS
        # Dec 15: with the measured closing work, the 35-minute window no longer fit a
        # 120-minute job (the 05:17 run was cancelled and recorded nothing). Under the
        # 150-minute limit (D-169) the full window fits again at Dec 16's 772 s restore.
        self.assertEqual(collection_seconds(MAXIMUM_COLLECTION_SECONDS, 0, 772), MAXIMUM_COLLECTION_SECONDS)
        left = collection_seconds(MAXIMUM_COLLECTION_SECONDS, 0, 2000)
        self.assertEqual(left, min(MAXIMUM_COLLECTION_SECONDS, STEP_SECONDS - 2000 - POST_COLLECTION_RESERVE_SECONDS))

    def test_source_probes_keep_the_twenty_minute_cap(self):
        import collect
        env = {'GITHUB_ACTIONS': 'true', 'GITHUB_REPOSITORY': collect.PROJECT}
        with patch.dict('os.environ', env):
            with self.assertRaisesRegex(ValueError, 'twenty minutes'):
                collect.execute('/nonexistent', 1201, source_probe=True)
