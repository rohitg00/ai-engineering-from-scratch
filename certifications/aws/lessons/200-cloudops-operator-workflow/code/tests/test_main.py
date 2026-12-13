import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[False,False,False]), "baseline", "No customer signal, no recorded change")

    def test_second_fixture(self):
        self.assertEqual(decide(*[True,True,True]), "correlate", "Queue age rises after a deployment")

    def test_third_fixture(self):
        self.assertEqual(decide(*[True,False,True]), "triage", "Error alarm with no observed change")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[True,False,False]), "observe", "An isolated slow request")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[False,True,True]), "baseline", "Only a change and an alarm of unknown scope")


if __name__ == '__main__':
    unittest.main()
