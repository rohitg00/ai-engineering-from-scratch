import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import reconciles, CASES


class ReviewTests(unittest.TestCase):

    def test_inference_bill_reconciles(self):
        self.assertTrue(reconciles(*CASES[0]))

    def test_more_calls_tagged_to_tenants(self):
        self.assertTrue(reconciles(*CASES[1]))

    def test_unknown_inference_usage_exceeds_ceiling(self):
        self.assertFalse(reconciles(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(reconciles(100, 101, 5))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            reconciles(-1, 95, 5)


if __name__ == "__main__":
    unittest.main()
