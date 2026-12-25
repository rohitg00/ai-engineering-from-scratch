import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import slo_met, CASES


class ReviewTests(unittest.TestCase):

    def test_baseline(self):
        self.assertTrue(slo_met(*CASES[0]))

    def test_alternate(self):
        self.assertTrue(slo_met(*CASES[1]))

    def test_boundary_failure(self):
        self.assertFalse(slo_met(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(slo_met(100, 0, 0, 99))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            slo_met(-1, 1, 100, 99)


if __name__ == "__main__":
    unittest.main()
