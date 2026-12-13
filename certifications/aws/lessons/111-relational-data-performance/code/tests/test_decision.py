import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class RelationalDataPerformanceTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(12, 50, 20, True, False), True)

    def test_reject_2(self):
        self.assertIs(accepts(12, 50, 20, True, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(12, 50, 20, False, False), False)

    def test_reject_4(self):
        self.assertIs(accepts(21, 50, 20, True, False), False)

    def test_accept_5(self):
        self.assertIs(accepts(12, 8, 20, False, True), True)

    def test_reject_6(self):
        self.assertIs(accepts(11, 10, 20, True, True), False)


if __name__ == "__main__":
    unittest.main()
