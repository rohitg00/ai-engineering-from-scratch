import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_quality_exactly_at_floor(self):
        self.assertEqual(decide(*('a', 'a', True, True, 88, 88)), 'gate passed')

    def test_no_integration_report(self):
        self.assertEqual(decide(*('a', 'a', True, None, 88, 88)), 'missing evidence')

    def test_no_unit_report(self):
        self.assertEqual(decide(*('a', 'a', None, True, 88, 88)), 'missing evidence')

    def test_candidate_differs(self):
        self.assertEqual(decide(*('a', 'b', True, True, 88, 88)), 'wrong artifact')

    def test_quality_below_floor(self):
        self.assertEqual(decide(*('a', 'a', True, True, 87, 88)), 'gate failed')

    def test_failing_unit_suite(self):
        self.assertEqual(decide(*('a', 'a', False, True, 99, 88)), 'gate failed')


if __name__ == "__main__":
    unittest.main()
