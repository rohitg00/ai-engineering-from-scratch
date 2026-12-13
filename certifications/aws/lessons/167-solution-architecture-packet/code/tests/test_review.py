import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import approve_packet, CASES


class ReviewTests(unittest.TestCase):

    def test_baseline(self):
        self.assertTrue(approve_packet(*CASES[0]))

    def test_alternate(self):
        self.assertTrue(approve_packet(*CASES[1]))

    def test_boundary_failure(self):
        self.assertFalse(approve_packet(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(approve_packet(1, 1, 0, 1, 1))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            approve_packet(-1, 1, 1, 1, 1)


if __name__ == "__main__":
    unittest.main()
