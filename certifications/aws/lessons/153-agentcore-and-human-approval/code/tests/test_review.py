import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import authorize, CASES


class ReviewTests(unittest.TestCase):

    def test_baseline(self):
        self.assertTrue(authorize(*CASES[0]))

    def test_alternate(self):
        self.assertTrue(authorize(*CASES[1]))

    def test_boundary_failure(self):
        self.assertFalse(authorize(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(authorize(15, 1200, 1300, 0))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            authorize(-1, 1200, 1200, 0)


if __name__ == "__main__":
    unittest.main()
