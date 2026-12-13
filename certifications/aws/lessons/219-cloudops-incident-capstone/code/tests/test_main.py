import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[False,False,False,False]), "collect incident evidence", "Incident lacks a validated timeline")

    def test_second_fixture(self):
        self.assertEqual(decide(*[True,False,False,False]), "validate recovery or rollback", "Stateful rollback has no restore proof")

    def test_third_fixture(self):
        self.assertEqual(decide(*[True,True,False,False]), "continue workload verification", "Rollback ran but queue is still behind")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[True,True,True,False]), "seek independent verification", "Responder observed only a local probe")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[True,True,True,True]), "close with evidence", "Customer probe and second observer agree")


if __name__ == '__main__':
    unittest.main()
