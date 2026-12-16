import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[True,0,2,False]), "advance batch", "Healthy canary and no errors")

    def test_second_fixture(self):
        self.assertEqual(decide(*[False,0,2,False]), "stop rollout", "Succeeded on host but canary unhealthy")

    def test_third_fixture(self):
        self.assertEqual(decide(*[True,2,2,False]), "stop rollout", "Error limit reached")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[True,1,2,False]), "advance batch", "Still within the local gate")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[True,0,2,True]), "deduplicate", "Duplicate rollout already active")


if __name__ == '__main__':
    unittest.main()
