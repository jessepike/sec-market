import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'web/scripts/pipeline'))
import snapshot  # noqa: E402


class Store:
    def read(self, key):
        return {'tasks': []}

    def get(self, ref):
        return '{"schemaVersion": 2, "sourceId": "s1", "runId": "r1", "revalidationRequired": ["u1", "u2"]}'


RECEIPT = {'runId': 'r1', 'taskId': 't1', 'attemptId': 'a1', 'sourceId': 's1', 'supplierId': 'acme',
           'retainedAuditVersion': 2, 'completedAt': '2026-12-01T06:00:00Z', 'processingManifest': {'sha256': 'x'}}
POLICY = {'sources': [{'id': 's1'}]}


class ReceiptMemoTests(unittest.TestCase):
    def run_markers(self, memo):
        with mock.patch('separation.original_contract', return_value=POLICY), \
                mock.patch('retained_audit.resolve_origin', return_value=RECEIPT), \
                mock.patch('retained_audit.HistoricalStoreView'), \
                mock.patch('retained_audit.verify_receipt') as verify, \
                mock.patch('retained_audit.separated_details',
                           return_value={'partitions': {'revalidationRequired': ['u1', 'u2']}}), \
                mock.patch('retained_audit.reference', return_value={'sha256': 'y'}):
            markers = [snapshot.document_marker(RECEIPT, url) for url in ('u1', 'u2', 'u1')]
            for item in markers:
                snapshot.verify_document_marker(item, Store(), memo)
            return verify.call_count

    def test_one_verification_per_receipt_with_a_memo(self):
        self.assertEqual(self.run_markers({}), 1)

    def test_without_a_memo_every_marker_verifies(self):
        self.assertEqual(self.run_markers(None), 3)

    def test_marker_outside_the_partition_still_fails_from_the_memo(self):
        memo = {}
        self.run_markers(memo)
        with mock.patch('retained_audit.reference', return_value={'sha256': 'y'}):
            bad = snapshot.document_marker(RECEIPT, 'u3')
        with self.assertRaises(Exception):
            snapshot.verify_document_marker(bad, Store(), memo)


if __name__ == '__main__':
    unittest.main()
