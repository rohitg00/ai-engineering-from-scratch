import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[False,True,True,True]), "check resource authorization", "Resource policy blocks the restore role")

    def test_second_fixture(self):
        self.assertEqual(decide(*[True,True,True,False]), "check key state", "Customer managed key disabled")

    def test_third_fixture(self):
        self.assertEqual(decide(*[True,False,True,True]), "check cross-account key authorization", "Caller IAM lacks decrypt")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[True,True,False,True]), "check cross-account key authorization", "Owning key policy lacks access")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[True,True,True,True]), "authorization ready", "Both sides authorize the synthetic operation")


if __name__ == '__main__':
    unittest.main()
