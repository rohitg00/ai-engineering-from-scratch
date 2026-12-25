import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[[80,120,130],100,2,False]), "alarm", "Two slow intervals")

    def test_second_fixture(self):
        self.assertEqual(decide(*[[80,120,90],100,2,False]), "ok", "One slow interval")

    def test_third_fixture(self):
        self.assertEqual(decide(*[[None,120,90],100,2,False]), "ok", "Missing sparse metric")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[[None,120,90],100,2,True]), "alarm", "Missing expected heartbeat")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[[100,100,90],100,2,False]), "alarm", "Exactly on the threshold")


if __name__ == '__main__':
    unittest.main()
