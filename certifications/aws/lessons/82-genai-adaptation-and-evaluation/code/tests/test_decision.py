import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(25, 20, 1), "draft with citations for review")

    def test_boundary(self):
        self.assertEqual(evaluate(20, 20, 1), "draft with citations for review")

    def test_counterfactual(self):
        self.assertEqual(evaluate(19, 20, 1), "retrieve narrower evidence or abstain")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(30, 20, 0), "abstain: no current authorized source")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(0, 20, 1)


if __name__ == "__main__":
    unittest.main()
