import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(1, 3, 1), "eligible for monitored pilot review")

    def test_boundary(self):
        self.assertEqual(evaluate(1, 3, 0), "hold for risk authority")

    def test_counterfactual(self):
        self.assertEqual(evaluate(0, 1, 1), "block: resolve legal and data questions")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(1, 2, 0), "eligible for monitored pilot review")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 3, 1)


if __name__ == "__main__":
    unittest.main()
