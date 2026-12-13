import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class ObservabilityAndBudgetGuardrailsTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(85, 100, True, True, 2), True)

    def test_reject_2(self):
        self.assertIs(accepts(101, 100, True, True, 2), False)

    def test_reject_3(self):
        self.assertIs(accepts(85, 100, False, True, 2), False)

    def test_reject_4(self):
        self.assertIs(accepts(85, 100, True, False, 2), False)

    def test_reject_5(self):
        self.assertIs(accepts(85, 100, True, True, 0), False)

    def test_accept_6(self):
        self.assertIs(accepts(100, 100, True, True, 2), True)


if __name__ == "__main__":
    unittest.main()
