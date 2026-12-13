import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(86, 1, 1), "approve one monitored rollout wave")

    def test_boundary(self):
        self.assertEqual(evaluate(80, 1, 1), "approve one monitored rollout wave")

    def test_counterfactual(self):
        self.assertEqual(evaluate(100, 0, 1), "hold: rehearse fallback")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(90, 1, 0), "hold: investigate pilot guardrails")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 1, 1)


if __name__ == "__main__":
    unittest.main()
