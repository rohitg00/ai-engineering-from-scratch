import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_case_1(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],True,True,True]), "allow release")

    def test_case_2(self):
        self.assertEqual(decide(*["us-west-2",["eu-west-1"],True,True,True]), "region not approved")

    def test_case_3(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],True,False,True]), "require protected representation")

    def test_case_4(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],False,False,False]), "require audit evidence")

    def test_case_5(self):
        self.assertEqual(decide(*["eu-west-1",["eu-west-1"],False,False,True]), "allow release")


if __name__ == "__main__":
    unittest.main()
