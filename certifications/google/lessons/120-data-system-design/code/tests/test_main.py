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

    def test_location(self):
        plan = self.plan
        plan['datasets']['raw'] = 'us'
        self.assertIn("raw violates residency", validate(plan))

    def test_least_privilege(self):
        plan = self.plan
        plan['grants']['reader'].append('raw.read')
        self.assertIn("reader grants do not match contract", validate(plan))

    def test_rpo(self):
        plan = self.plan
        plan['loss'] = 16
        self.assertIn("recovery point missed", validate(plan))

    def test_rto(self):
        plan = self.plan
        plan['recovery'] = 61
        self.assertIn("recovery time missed", validate(plan))

    def test_environment(self):
        plan = self.plan
        plan['environment_isolated'] = False
        self.assertIn("development shares production access", validate(plan))


if __name__ == "__main__":
    unittest.main()
