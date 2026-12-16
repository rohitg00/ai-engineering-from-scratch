import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[30,95,40,40]), "observe", "Queue age still within objective")

    def test_second_fixture(self):
        self.assertEqual(decide(*[120,35,95,50]), "storage", "High volume saturation")

    def test_third_fixture(self):
        self.assertEqual(decide(*[120,93,50,48]), "compute", "High CPU saturation")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[120,44,42,96]), "database", "High connection saturation")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[120,94,95,30]), "investigate", "Competing saturation signals")


if __name__ == '__main__':
    unittest.main()
