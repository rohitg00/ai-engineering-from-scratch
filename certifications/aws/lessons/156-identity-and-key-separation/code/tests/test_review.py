import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import permit_read, CASES


class ReviewTests(unittest.TestCase):

    def test_training_role_can_decrypt_approved_data(self):
        self.assertTrue(permit_read(*CASES[0]))

    def test_fresh_training_session(self):
        self.assertTrue(permit_read(*CASES[1]))

    def test_training_session_expired(self):
        self.assertFalse(permit_read(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(permit_read(1, 20, 1, 0, 0))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            permit_read(-1, 20, 1, 1, 0)


if __name__ == "__main__":
    unittest.main()
