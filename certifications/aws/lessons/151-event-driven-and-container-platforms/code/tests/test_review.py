import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import can_replay, CASES


class ReviewTests(unittest.TestCase):

    def test_embedding_checkpoint_still_retained(self):
        self.assertTrue(can_replay(*CASES[0]))

    def test_longer_revision_retention(self):
        self.assertTrue(can_replay(*CASES[1]))

    def test_embedding_checkpoint_expired(self):
        self.assertFalse(can_replay(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(can_replay(36, 25, 12))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            can_replay(-1, 24, 12)


if __name__ == "__main__":
    unittest.main()
