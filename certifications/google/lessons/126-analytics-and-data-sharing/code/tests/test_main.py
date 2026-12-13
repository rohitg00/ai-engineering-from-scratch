import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, validate, project


class LabTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_reference_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_region(self):
        plan = self.plan
        plan['consumer_region'] = 'us'
        self.assertIn("location contract violated", validate(plan))

    def test_raw_grant(self):
        plan = self.plan
        plan['direct_raw_access'] = True
        self.assertIn("consumer bypasses sharing boundary", validate(plan))

    def test_sensitive_column(self):
        plan = self.plan
        plan['columns'].append('prompt')
        self.assertIn("projection exposes unapproved columns", validate(plan))

    def test_sensitive_row(self):
        plan = self.plan
        plan['allowed_markets'].append('ca')
        self.assertIn("projection exposes unapproved markets", validate(plan))

    def test_bytes(self):
        plan = self.plan
        plan['bytes_processed'] = 2100
        self.assertIn("scan exceeds budget", validate(plan))

    def test_projection(self):
        plan = self.plan
        self.assertEqual(project(plan), [{'market': 'fr', 'day': '2026-12-12', 'eval_cases': 90}])


if __name__ == "__main__":
    unittest.main()
