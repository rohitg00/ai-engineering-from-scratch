import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import outcome_gap


class LabTests(unittest.TestCase):
    def test_different_rates(self):
        self.assertEqual(outcome_gap(90, 100, 6, 10), 0.3)

    def test_equal_rates(self):
        self.assertEqual(outcome_gap(8, 10, 80, 100), 0.0)

    def test_missing_group(self):
        self.assertEqual(outcome_gap(0, 0, 6, 10), None)

    def test_maximum_gap(self):
        self.assertEqual(outcome_gap(0, 10, 10, 10), 1.0)

    def test_fractional_gap(self):
        self.assertEqual(outcome_gap(3, 5, 2, 5), 0.2)


if __name__ == "__main__":
    unittest.main()
