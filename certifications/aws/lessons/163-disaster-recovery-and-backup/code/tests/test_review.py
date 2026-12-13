import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import recovery_passes, CASES


class ReviewTests(unittest.TestCase):

    def test_cited_retrieval_restored_in_time(self):
        self.assertTrue(recovery_passes(*CASES[0]))

    def test_warm_vector_recovery(self):
        self.assertTrue(recovery_passes(*CASES[1]))

    def test_vector_restore_exceeds(self):
        self.assertFalse(recovery_passes(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(recovery_passes(6, 20, 6, 11, 40, 10))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            recovery_passes(-1, 28, 6, 10, 40, 10)


if __name__ == "__main__":
    unittest.main()
