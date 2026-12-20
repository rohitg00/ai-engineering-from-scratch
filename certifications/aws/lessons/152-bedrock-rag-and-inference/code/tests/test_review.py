import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import can_release, CASES


class ReviewTests(unittest.TestCase):

    def test_baseline(self):
        self.assertTrue(can_release(*CASES[0]))

    def test_alternate(self):
        self.assertTrue(can_release(*CASES[1]))

    def test_boundary_failure(self):
        self.assertFalse(can_release(*CASES[2]))

    def test_insufficient_citation_coverage(self):
        self.assertFalse(can_release(93, 100, 94, 0))

    def test_independent_failure(self):
        self.assertFalse(can_release(1, 0, 94, 0))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            can_release(-1, 100, 94, 0)


if __name__ == "__main__":
    unittest.main()
