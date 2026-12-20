import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, aggregate, validate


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

    def test_stale_watermark_cannot_reopen_an_evicted_window(self):
        first = {'id': 'a', 'time': 20, 'watermark': 22, 'interaction_count': 4}
        next_window = {'id': 'd', 'time': 66, 'watermark': 93, 'interaction_count': 5}
        result = aggregate([first, next_window, first], 60, 30)
        self.assertEqual(result, {"totals": {"0": 4, "60": 5}, "duplicates": 0, "corrections": ["a"]})


if __name__ == "__main__":
    unittest.main()
