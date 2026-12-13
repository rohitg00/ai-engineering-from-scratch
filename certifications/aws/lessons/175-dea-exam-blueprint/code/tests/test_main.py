import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[65]), [22,17,14,12])

    def test_case_2(self):
        self.assertEqual(decide(*[50]), [17,13,11,9])

    def test_case_3(self):
        self.assertEqual(decide(*[10]), [3,3,2,2])

    def test_case_4(self):
        self.assertEqual(decide(*[1]), [1,0,0,0])

    def test_case_5(self):
        self.assertEqual(decide(*[0]), [0,0,0,0])


if __name__ == "__main__":
    unittest.main()
