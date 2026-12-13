import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import minutes_saved


class LabTests(unittest.TestCase):
    def test_net_savings(self):
        self.assertEqual(minutes_saved(30, 5, 10, 3), 12)

    def test_break_even(self):
        self.assertEqual(minutes_saved(15, 5, 10, 0), 0)

    def test_net_loss(self):
        self.assertEqual(minutes_saved(10, 2, 6, 5), -3)

    def test_no_draft_cost(self):
        self.assertEqual(minutes_saved(12, 0, 4, 0), 8)

    def test_review_and_rework_erase_savings(self):
        self.assertEqual(minutes_saved(20, 4, 3, 13), 0)


if __name__ == "__main__":
    unittest.main()
