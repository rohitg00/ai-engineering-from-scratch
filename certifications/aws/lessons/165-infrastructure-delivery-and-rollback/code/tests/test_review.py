import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import promote_artifact, CASES


class ReviewTests(unittest.TestCase):

    def test_approved_bundle_and_quality_canary_pass(self):
        self.assertTrue(promote_artifact(*CASES[0]))

    def test_lower_canary_failure_rate(self):
        self.assertTrue(promote_artifact(*CASES[1]))

    def test_model_canary_exceeds_failure_ceiling(self):
        self.assertFalse(promote_artifact(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(promote_artifact(1, 100, 2, 0, 1))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            promote_artifact(-1, 100, 2, 1, 1)


if __name__ == "__main__":
    unittest.main()
