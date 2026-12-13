import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*["red maple leaves turn gold",3,0]), [[0,3,"red maple leaves"],[3,5,"turn gold"]])

    def test_case_2(self):
        self.assertEqual(decide(*["red maple leaves turn gold",3,1]), [[0,3,"red maple leaves"],[2,5,"leaves turn gold"]])

    def test_case_3(self):
        self.assertEqual(decide(*["   ",3,1]), [])

    def test_case_4(self):
        self.assertEqual(decide(*["oak fir pine",3,2]), [[0,3,"oak fir pine"]])

    def test_case_5(self):
        self.assertEqual(decide("a x b c d", 2, 1), [[0, 2, "a x"], [1, 3, "x b"], [2, 4, "b c"], [3, 5, "c d"]])


if __name__ == "__main__":
    unittest.main()
