import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(4, 3, 1), "shortlist for controlled pilot")

    def test_boundary(self):
        self.assertEqual(evaluate(3, 3, 1), "shortlist for controlled pilot")

    def test_counterfactual(self):
        self.assertEqual(evaluate(5, 5, 0), "hold: mandatory constraint unsatisfied")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(5, 2, 1), "test the delivery assumption")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 3, 1)


if __name__ == "__main__":
    unittest.main()
