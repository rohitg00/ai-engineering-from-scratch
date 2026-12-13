import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import fits_budget, CASES


class ReviewTests(unittest.TestCase):

    def test_baseline(self):
        self.assertTrue(fits_budget(*CASES[0]))

    def test_alternate(self):
        self.assertTrue(fits_budget(*CASES[1]))

    def test_boundary_failure(self):
        self.assertFalse(fits_budget(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(fits_budget(100, 0, 0, 40))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            fits_budget(-1, 800, 100, 40)


if __name__ == "__main__":
    unittest.main()
