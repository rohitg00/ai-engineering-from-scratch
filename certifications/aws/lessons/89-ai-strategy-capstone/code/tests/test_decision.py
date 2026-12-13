import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import evaluate


class DecisionTests(unittest.TestCase):
    def test_reference(self):
        self.assertEqual(evaluate(1, 1, 1, 3), "fund one bounded and monitored pilot")

    def test_boundary(self):
        self.assertEqual(evaluate(1, 1, 1, 0), "redesign or stop: no conservative net benefit")

    def test_counterfactual(self):
        self.assertEqual(evaluate(1, 0, 1, 10), "hold: establish a comparable baseline")

    def test_alternate_evidence(self):
        self.assertEqual(evaluate(0, 1, 0, 20), "hold: resolve governance and continuity")

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            evaluate(-1, 1, 1, 3)


if __name__ == "__main__":
    unittest.main()
