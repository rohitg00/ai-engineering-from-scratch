import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import priority


class LabTests(unittest.TestCase):
    def test_weighted_gap(self):
        self.assertEqual(priority(28, 4, 7), 12.0)

    def test_lower_gap(self):
        self.assertEqual(priority(20, 4, 5), 4.0)

    def test_all_missed(self):
        self.assertEqual(priority(14, 0, 2), 14.0)

    def test_all_correct(self):
        self.assertEqual(priority(24, 6, 6), 0.0)

    def test_no_sample(self):
        self.assertEqual(priority(14, 0, 0), None)


if __name__ == "__main__":
    unittest.main()
