import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(70, 50, 1), "positive ROI: review for expansion")

    def test_boundary(self):
        self.assertEqual(evaluate(50, 50, 1), "break even: verify assumptions")

    def test_counterfactual(self):
        self.assertEqual(evaluate(35, 50, 1), "negative ROI: redesign or stop")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(70, 50, 0), "pause: guardrail breached")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 50, 1)


if __name__ == "__main__":
    unittest.main()
