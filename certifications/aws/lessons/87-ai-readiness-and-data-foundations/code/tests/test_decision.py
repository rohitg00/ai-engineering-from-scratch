import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(92, 1, 1), "ready for bounded data validation")

    def test_boundary(self):
        self.assertEqual(evaluate(90, 1, 1), "ready for bounded data validation")

    def test_counterfactual(self):
        self.assertEqual(evaluate(89, 1, 1), "repair label coverage before prediction")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(100, 1, 0), "hold: no accountable authorized source")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 1, 1)


if __name__ == "__main__":
    unittest.main()
