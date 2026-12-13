import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decide


class DecisionTests(unittest.TestCase):
    def test_first_failure_or_boundary(self):
        self.assertEqual(decide(*[False,False,False,True]), "inspect authoritative DNS", "Authoritative record has wrong target")

    def test_second_fixture(self):
        self.assertEqual(decide(*[True,False,False,True]), "inspect resolver cache", "Resolver still caches old endpoint")

    def test_third_fixture(self):
        self.assertEqual(decide(*[True,True,False,True]), "inspect edge cache", "Only cached edge content is stale")

    def test_fourth_fixture(self):
        self.assertEqual(decide(*[True,True,False,False]), "inspect origin response", "Origin still serves the old version")

    def test_final_or_alternate(self):
        self.assertEqual(decide(*[True,True,True,True]), "verify client response", "Upstream layers agree")


if __name__ == '__main__':
    unittest.main()
