import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(20, 0), "evaluate a read-only assistant")

    def test_boundary(self):
        self.assertEqual(evaluate(0, 0), "enforce fixed rules")

    def test_counterfactual(self):
        self.assertEqual(evaluate(20, 1), "hold autonomous writes")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(0, 1), "enforce fixed rules")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 0)


if __name__ == "__main__":
    unittest.main()
