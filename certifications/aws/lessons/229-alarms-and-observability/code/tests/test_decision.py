import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_two_breaches(self):
        self.assertEqual(decide(*([90, 10, 90], 80, 2, False)), 'alarm')

    def test_missing_heartbeat_policy(self):
        self.assertEqual(decide(*([None, 90, 10], 80, 2, True)), 'alarm')

    def test_undetermined_telemetry(self):
        self.assertEqual(decide(*([None, 90, 10], 80, 2, False)), 'insufficient evidence')

    def test_known_healthy(self):
        self.assertEqual(decide(*([10, 12, None], 80, 2, False)), 'ok')

    def test_inclusive_threshold(self):
        self.assertEqual(decide(*([80, 81, 10], 80, 2, False)), 'alarm')


if __name__ == "__main__":
    unittest.main()
