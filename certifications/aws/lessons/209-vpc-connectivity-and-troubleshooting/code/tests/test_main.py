import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[False,True,True,True,True]), "route", "Wrong subnet association")

    def test_second_fixture(self):
        self.assertEqual(decide(*[True,False,True,True,True]), "security group", "Target port not allowed")

    def test_third_fixture(self):
        self.assertEqual(decide(*[True,True,False,True,True]), "forward ACL", "Forward packet denied")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[True,True,True,False,True]), "return ACL", "Ephemeral ports missing")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[True,True,True,True,False]), "listener", "No process accepts the port")

    def test_healthy_end_to_end(self):
        self.assertEqual(decide(*[True,True,True,True,True]), "test the application", "Configuration and listener appear ready")


if __name__ == '__main__':
    unittest.main()
