import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import continue_drill, CASES


class ReviewTests(unittest.TestCase):

    def test_prediction_failures_within_stop_budget(self):
        self.assertTrue(continue_drill(*CASES[0]))

    def test_fewer_invalid_predictions(self):
        self.assertTrue(continue_drill(*CASES[1]))

    def test_prediction_failures_trigger_abort(self):
        self.assertFalse(continue_drill(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(continue_drill(1, 100, 3, 0))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            continue_drill(-1, 100, 3, 1)


if __name__ == "__main__":
    unittest.main()
