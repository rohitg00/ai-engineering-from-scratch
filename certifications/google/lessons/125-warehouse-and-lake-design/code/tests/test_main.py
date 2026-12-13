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

    def test_grain(self):
        plan = self.plan
        plan['facts'].append(plan['facts'][0])
        self.assertIn("fact grain violated", validate(plan))

    def test_missing(self):
        plan = self.plan
        plan['dimension'].pop()
        self.assertIn("missing dimension match", validate(plan))

    def test_fanout(self):
        plan = self.plan
        plan['dimension'].append(plan['dimension'][0])
        self.assertIn("join fans out", validate(plan))

    def test_reconcile(self):
        plan = self.plan
        plan['facts'][0]['tokens'] = 8
        self.assertIn("joined total differs", validate(plan))

    def test_catalog(self):
        plan = self.plan
        plan['catalog'].pop('lineage')
        self.assertIn("catalog metadata incomplete", validate(plan))


if __name__ == "__main__":
    unittest.main()
