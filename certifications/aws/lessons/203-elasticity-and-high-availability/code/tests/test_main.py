import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[[2,2],80,20]), "hold", "Balanced fleet at target")

    def test_second_fixture(self):
        self.assertEqual(decide(*[[2,2],81,20]), "scale out", "Backlog above utilization target")

    def test_third_fixture(self):
        self.assertEqual(decide(*[[4,0],40,20]), "restore zone diversity", "All healthy targets in one zone")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[[0,0],12,20]), "restore service", "No ready targets")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[[1,2],30,20]), "hold", "Uneven but healthy across zones")


if __name__ == '__main__':
    unittest.main()
