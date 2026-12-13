import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import permit_partner_query, CASES


class ReviewTests(unittest.TestCase):

    def test_approved_aggregate_evaluation(self):
        self.assertTrue(permit_partner_query(*CASES[0]))

    def test_fresh_evaluation_exception(self):
        self.assertTrue(permit_partner_query(*CASES[1]))

    def test_model_evaluation_exception_expired(self):
        self.assertFalse(permit_partner_query(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(permit_partner_query(7, 14, 1, 1))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            permit_partner_query(-1, 14, 0, 1)


if __name__ == "__main__":
    unittest.main()
