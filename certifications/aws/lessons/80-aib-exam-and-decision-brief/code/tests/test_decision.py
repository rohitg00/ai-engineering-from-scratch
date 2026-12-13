import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(30, 2), "ready for experiment review")

    def test_boundary(self):
        self.assertEqual(evaluate(29, 2), "collect missing evidence")

    def test_counterfactual(self):
        self.assertEqual(evaluate(50, 1), "collect missing evidence")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(100, 2), "ready for experiment review")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 2)


if __name__ == "__main__":
    unittest.main()
