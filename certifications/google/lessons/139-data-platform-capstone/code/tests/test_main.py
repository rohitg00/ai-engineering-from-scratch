import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, validate


class LabTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_reference_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_warehouse(self):
        plan = self.plan
        plan['served_total'] -= 1
        self.assertIn("warehouse reconciliation", validate(plan))

    def test_batch(self):
        plan = self.plan
        plan['replay_digest'] += '-changed'
        self.assertIn("batch idempotence", validate(plan))

    def test_stream(self):
        plan = self.plan
        plan['corrected_late'] -= 1
        self.assertIn("stream reconciliation", validate(plan))

    def test_access(self):
        plan = self.plan
        plan['consumer_can_read_raw'] = True
        self.assertIn("authorized access", validate(plan))

    def test_recovery(self):
        plan = self.plan
        plan['restore_minutes'] = 61
        self.assertIn("isolated recovery", validate(plan))

    def test_retrieval_canary_blocks_revoked_access(self):
        self.plan['revoked_chunk_returned'] = True
        self.assertIn("retrieval canary", validate(self.plan))

    def test_retrieval_canary_requires_candidate_and_positive_control(self):
        for key, value in (('canary_index', self.plan['rollback_index']),
                           ('allowed_chunk_returned', False),
                           ('rollback_index', self.plan['candidate_index'])):
            with self.subTest(key=key):
                self.assertIn("retrieval canary", validate({**self.plan, key: value}))

    def test_retrieval_canary_requires_named_indexes_and_boolean_observations(self):
        for changes in ({"candidate_index": "", "canary_index": ""},
                        {"rollback_index": " "},
                        {"revoked_chunk_returned": None},
                        {"allowed_chunk_returned": 1}):
            with self.subTest(changes=changes):
                self.assertIn("retrieval canary", validate({**self.plan, **changes}))


if __name__ == "__main__":
    unittest.main()
