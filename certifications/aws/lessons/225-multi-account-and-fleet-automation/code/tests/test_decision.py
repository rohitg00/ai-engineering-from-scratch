import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_complete_clean_pilot(self):
        self.assertEqual(decide(*(2, 2, 0, 2, 0)), 'next wave')

    def test_no_targets(self):
        self.assertEqual(decide(*(0, 0, 0, 2, 0)), 'fix target set')

    def test_over_concurrency_goal(self):
        self.assertEqual(decide(*(3, 3, 0, 2, 0)), 'fix target set')

    def test_pilot_errors(self):
        self.assertEqual(decide(*(2, 1, 1, 2, 0)), 'stop expansion')

    def test_missing_pilot_result(self):
        self.assertEqual(decide(*(2, 1, 0, 2, 0)), 'await evidence')


if __name__ == "__main__":
    unittest.main()
