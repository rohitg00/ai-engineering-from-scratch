import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_both_at_limits(self):
        self.assertEqual(decide(*(True, 30, 5, 30, 5)), 'objectives met')

    def test_unverified_restore(self):
        self.assertEqual(decide(*(False, 20, 2, 30, 5)), 'verify restored service')

    def test_slow_restore(self):
        self.assertEqual(decide(*(True, 31, 2, 30, 5)), 'missed RTO')

    def test_stale_backup(self):
        self.assertEqual(decide(*(True, 20, 6, 30, 5)), 'missed RPO')

    def test_slow_and_stale(self):
        self.assertEqual(decide(*(True, 31, 6, 30, 5)), 'missed RTO and RPO')


if __name__ == "__main__":
    unittest.main()
