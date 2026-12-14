import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import ready_to_promote, CASES


class ReviewTests(unittest.TestCase):

    def test_model_cutover_gate_passes(self):
        self.assertTrue(ready_to_promote(*CASES[0]))

    def test_catalog_caught_up_before_cutover(self):
        self.assertTrue(ready_to_promote(*CASES[1]))

    def test_knowledge_catalog_lag_blocks_promotion(self):
        self.assertFalse(ready_to_promote(*CASES[2]))

    def test_independent_failure(self):
        self.assertFalse(ready_to_promote(1, 30, 1, 1))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            ready_to_promote(-1, 30, 0, 1)


if __name__ == "__main__":
    unittest.main()
