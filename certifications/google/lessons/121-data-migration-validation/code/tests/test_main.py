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

    def test_log_order(self):
        plan = self.plan
        plan['applied_offset'] = 99
        self.assertIn("offsets out of order", validate(plan))

    def test_catchup(self):
        plan = self.plan
        plan['applied_offset'] = 117
        self.assertIn("target has not reached write fence", validate(plan))

    def test_same_count_wrong_value(self):
        plan = self.plan
        plan['target']['A'] = 49
        self.assertIn("mismatch for A", validate(plan))

    def test_null_value_requires_record_on_both_sides(self):
        self.plan['source']['B'] = None
        self.plan['target']['B'] = None
        self.assertEqual(validate(self.plan), [])
        for side in ('source', 'target'):
            with self.subTest(side=side):
                del self.plan[side]['B']
                self.assertIn("mismatch for B", validate(self.plan))
                self.plan[side]['B'] = None

    def test_excess_lag(self):
        plan = self.plan
        plan['lag_seconds'] = 16
        self.assertIn("replication lag exceeds budget", validate(plan))

    def test_rollback(self):
        plan = self.plan
        plan['rollback_ready'] = False
        self.assertIn("rollback not rehearsed", validate(plan))


if __name__ == "__main__":
    unittest.main()
