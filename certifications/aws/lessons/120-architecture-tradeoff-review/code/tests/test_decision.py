import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class ArchitectureTradeoffReviewTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(2, 15, 60, 100, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(1, 1, 5, 60, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(2, 16, 55, 80, True), False)

    def test_reject_4(self):
        self.assertIs(accepts(2, 1, 61, 80, True), False)

    def test_reject_5(self):
        self.assertIs(accepts(3, 1, 20, 101, True), False)

    def test_reject_6(self):
        self.assertIs(accepts(2, 3, 30, 80, False), False)


if __name__ == "__main__":
    unittest.main()
