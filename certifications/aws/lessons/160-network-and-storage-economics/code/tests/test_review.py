import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import rate_within_limit, CASES


class ReviewTests(unittest.TestCase):

    def test_model_distribution_meets_blended_budget(self):
        self.assertTrue(rate_within_limit(*CASES[0]))

    def test_cache_absorbs_model_rollout(self):
        self.assertTrue(rate_within_limit(*CASES[1]))

    def test_cold_model_traffic_breaches_budget(self):
        self.assertFalse(rate_within_limit(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(rate_within_limit(1, 1, 0, 18))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            rate_within_limit(-1, 400, 100, 18)


if __name__ == "__main__":
    unittest.main()
