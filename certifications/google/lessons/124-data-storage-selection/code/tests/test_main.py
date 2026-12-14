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

    def test_transaction(self):
        plan = self.plan
        plan['transactions'] = True
        self.assertIn("selected Spanner", validate(plan))

    def test_region(self):
        plan = self.plan
        plan['region'] = 'us'
        self.assertIn("selected None", validate(plan))

    def test_latency(self):
        plan = self.plan
        plan['max_p95_ms'] = 7
        self.assertIn("selected None", validate(plan))

    def test_access_pattern(self):
        plan = self.plan
        plan.update(pattern='scan', max_p95_ms=500)
        self.assertIn("selected BigQuery", validate(plan))

    def test_estimated_cost(self):
        plan = self.plan
        plan['services'][0]['monthly'] = 200
        self.assertIn("selected Spanner", validate(plan))


if __name__ == "__main__":
    unittest.main()
