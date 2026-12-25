import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class ComputePurchasingTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(60, 40, 100, 25, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(60, 41, 100, 25, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(60, 40, 100, 25, False), False)

    def test_accept_4(self):
        self.assertIs(accepts(60, 40, 100, 0, False), True)

    def test_reject_5(self):
        self.assertIs(accepts(40, 65, 100, 0, True), False)

    def test_accept_6(self):
        self.assertIs(accepts(40, 55, 100, 70, True), True)


if __name__ == "__main__":
    unittest.main()
