import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, diagnose, validate


class LabTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_reference_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_source(self):
        plan = self.plan
        plan['source_healthy'] = False
        self.assertEqual(diagnose(plan), "restore-upstream")
        self.assertIn("repair is not supported by telemetry", validate(plan))

    def test_capacity(self):
        plan = self.plan
        plan['slot_utilization'] = 0.55
        self.assertEqual(diagnose(plan), "inspect-stages")
        self.assertIn("repair is not supported by telemetry", validate(plan))

    def test_partition(self):
        plan = self.plan
        plan['replay_partition'] = '2026-12-11'
        self.assertIn("replay targets the wrong partition", validate(plan))

    def test_freshness(self):
        plan = self.plan
        plan['recovery_freshness'] = 25
        self.assertIn("freshness not restored", validate(plan))

    def test_restore(self):
        plan = self.plan
        plan['restore_verified'] = False
        self.assertIn("restore evidence missing", validate(plan))


if __name__ == "__main__":
    unittest.main()
