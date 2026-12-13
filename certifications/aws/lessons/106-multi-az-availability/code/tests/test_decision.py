import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class MultiAzAvailabilityTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(2, 2, 2, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(2, 1, 2, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(1, 2, 2, True), False)

    def test_reject_4(self):
        self.assertIs(accepts(2, 2, 2, False), False)

    def test_accept_5(self):
        self.assertIs(accepts(3, 2, 2, True), True)

    def test_reject_6(self):
        self.assertIs(accepts(2, 0, 1, True), False)


if __name__ == "__main__":
    unittest.main()
