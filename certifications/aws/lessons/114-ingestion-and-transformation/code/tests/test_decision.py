import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class IngestionAndTransformationTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(24, 10, 14, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(24, 11, 14, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(24, 10, 14, False), False)

    def test_reject_4(self):
        self.assertIs(accepts(23, 10, 14, True), False)

    def test_accept_5(self):
        self.assertIs(accepts(25, 10, 14, True), True)

    def test_accept_6(self):
        self.assertIs(accepts(12, 11, 0, True), True)


if __name__ == "__main__":
    unittest.main()
