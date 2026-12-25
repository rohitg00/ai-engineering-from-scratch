import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class McpServiceCapstoneTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(True, True, True, True, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(False, True, True, True, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(True, False, True, True, True), False)

    def test_reject_4(self):
        self.assertIs(accepts(True, True, False, True, True), False)

    def test_reject_5(self):
        self.assertIs(accepts(True, True, True, False, True), False)

    def test_reject_6(self):
        self.assertIs(accepts(True, True, True, True, False), False)


if __name__ == "__main__":
    unittest.main()
