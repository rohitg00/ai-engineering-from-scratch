import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_healthy_cohort(self):
        self.assertEqual(decide(*(True, 10, 0, 10, 0.1)), 'advance')

    def test_tiny_cohort(self):
        self.assertEqual(decide(*(True, 9, 3, 10, 0.1)), 'observe')

    def test_threshold_breach(self):
        self.assertEqual(decide(*(True, 10, 1, 10, 0.1)), 'roll back')

    def test_breaking_migration(self):
        self.assertEqual(decide(*(False, 10, 0, 10, 0.1)), 'block rollout')

    def test_no_traffic(self):
        self.assertEqual(decide(*(True, 0, 0, 10, 0.1)), 'observe')

    def test_no_traffic_with_zero_sample_floor(self):
        self.assertEqual(decide(*(True, 0, 0, 0, 0.1)), 'observe')


if __name__ == "__main__":
    unittest.main()
