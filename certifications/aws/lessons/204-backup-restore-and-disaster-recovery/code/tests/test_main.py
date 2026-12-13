import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[15,60,True,15,60]), "objectives met", "Exactly meets both objectives")

    def test_second_fixture(self):
        self.assertEqual(decide(*[16,30,True,15,60]), "RPO", "Too much data loss")

    def test_third_fixture(self):
        self.assertEqual(decide(*[5,65,True,15,60]), "RTO", "Restore takes too long")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[20,90,True,15,60]), "RPO + RTO", "Both bounds missed")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[1,10,False,15,60]), "invalid restore", "Sample application read fails")


if __name__ == '__main__':
    unittest.main()
