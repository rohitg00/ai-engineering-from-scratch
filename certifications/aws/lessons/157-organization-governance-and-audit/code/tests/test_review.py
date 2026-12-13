import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import accept_record, CASES


class ReviewTests(unittest.TestCase):

    def test_model_audit_retention_met(self):
        self.assertTrue(accept_record(*CASES[0]))

    def test_longer_protected_trail_history(self):
        self.assertTrue(accept_record(*CASES[1]))

    def test_model_audit_history_expires_too_early(self):
        self.assertFalse(accept_record(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(accept_record(730, 365, 0))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            accept_record(-1, 365, 1)


if __name__ == "__main__":
    unittest.main()
