import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_balanced_two_zone_fleet(self):
        self.assertEqual(decide(*([4, 4], 4, 10, 40)), 'capacity sufficient')

    def test_largest_zone_dominates(self):
        self.assertEqual(decide(*([7, 1], 4, 10, 40)), 'raise surviving capacity')

    def test_single_serving_zone(self):
        self.assertEqual(decide(*([8, 0], 4, 10, 40)), 'add a failure domain')

    def test_throughput_bottleneck(self):
        self.assertEqual(decide(*([4, 4], 4, 8, 40)), 'raise surviving capacity')

    def test_three_zone_headroom(self):
        self.assertEqual(decide(*([2, 2, 2], 4, 10, 40)), 'capacity sufficient')


if __name__ == "__main__":
    unittest.main()
