import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import meets_write_slo, CASES


class ReviewTests(unittest.TestCase):

    def test_dataset_assignments_stay_consistent(self):
        self.assertTrue(meets_write_slo(*CASES[0]))

    def test_all_writes_within_latency_budget(self):
        self.assertTrue(meets_write_slo(*CASES[1]))

    def test_training_run_uses_incorrect_revision(self):
        self.assertFalse(meets_write_slo(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(meets_write_slo(100, 2, 0))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            meets_write_slo(-1, 1, 0)


if __name__ == "__main__":
    unittest.main()
