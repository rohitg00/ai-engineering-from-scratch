import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*[[["extract",["transient","ok"]],["check",["ok"]]],2]), ["release","ready"])

    def test_case_2(self):
        self.assertEqual(decide(*[[["extract",["denied"]],["check",["ok"]]],2]), ["extract","stop"])

    def test_case_3(self):
        self.assertEqual(decide(*[[["extract",["transient","ok"]]],1]), ["extract","exhausted"])

    def test_case_4(self):
        self.assertEqual(decide(*[[["extract",[]]],2]), ["extract","pending"])

    def test_case_5(self):
        self.assertEqual(decide(*[[["extract",["ok"]],["check",["invalid"]]],1]), ["check","stop"])


if __name__ == "__main__":
    unittest.main()
