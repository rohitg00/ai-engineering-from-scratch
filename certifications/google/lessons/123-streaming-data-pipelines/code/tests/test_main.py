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

    def test_producer_time(self):
        plan = self.plan
        plan['events'][0]['time'] = 63
        self.assertIn("totals differs", validate(plan))

    def test_duplicates(self):
        plan = self.plan
        plan['events'][1]['id'] = 'e'
        self.assertIn("duplicates differs", validate(plan))

    def test_too_late(self):
        plan = self.plan
        plan['events'][3]['watermark'] = 90
        self.assertIn("corrections differs", validate(plan))

    def test_window_width(self):
        plan = self.plan
        plan['window_seconds'] = 120
        self.assertIn("totals differs", validate(plan))

    def test_correction_order(self):
        plan = self.plan
        plan['expected']['corrections'] = []
        self.assertIn("corrections differs", validate(plan))


if __name__ == "__main__":
    unittest.main()
