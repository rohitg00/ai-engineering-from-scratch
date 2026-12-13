import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decide


class DecisionTests(unittest.TestCase):
    def test_matching_code_and_fee(self):
        self.assertEqual(decide(*('DOP-C02', 'DOP-C02', True, 300, 300)), 'ready to plan')

    def test_different_guide(self):
        self.assertEqual(decide(*('DOP-C02', 'DOP-C01', True, 300, 300)), 'switch guide')

    def test_delivery_unavailable(self):
        self.assertEqual(decide(*('DOP-C02', 'DOP-C02', False, 300, 300)), 'check delivery language')

    def test_fee_over_budget(self):
        self.assertEqual(decide(*('DOP-C02', 'DOP-C02', True, 310, 300)), 'review budget')

    def test_budget_headroom(self):
        self.assertEqual(decide(*('DOP-C02', 'DOP-C02', True, 300, 350)), 'ready to plan')


if __name__ == "__main__":
    unittest.main()
