import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import ready_to_promote, CASES


class ReviewTests(unittest.TestCase):

    def test_baseline(self):
        self.assertTrue(ready_to_promote(*CASES[0]))

    def test_alternate(self):
        self.assertTrue(ready_to_promote(*CASES[1]))

    def test_boundary_failure(self):
        self.assertFalse(ready_to_promote(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(ready_to_promote(1, 30, 1, 1))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            ready_to_promote(-1, 30, 0, 1)


if __name__ == "__main__":
    unittest.main()
