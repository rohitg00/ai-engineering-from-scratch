import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[True,False,False,False]), "reconcile drift", "Manual security group hotfix")

    def test_second_fixture(self):
        self.assertEqual(decide(*[False,True,True,False]), "require recovery proof", "Stateful replacement, no drill")

    def test_third_fixture(self):
        self.assertEqual(decide(*[False,True,True,True]), "review for execution", "Stateful replacement with a proven restore")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[False,True,False,False]), "review for execution", "Stateless replacement")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[False,False,True,False]), "review for execution", "In-place stateful change")


if __name__ == '__main__':
    unittest.main()
