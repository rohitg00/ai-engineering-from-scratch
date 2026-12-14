import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class RegionalAndGlobalNetworkingTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(True, False, True, True, False), True)

    def test_reject_2(self):
        self.assertIs(accepts(True, False, True, False, True), False)

    def test_accept_3(self):
        self.assertIs(accepts(False, True, True, False, True), True)

    def test_reject_4(self):
        self.assertIs(accepts(False, True, True, True, False), False)

    def test_reject_5(self):
        self.assertIs(accepts(True, False, False, True, False), False)

    def test_accept_6(self):
        self.assertIs(accepts(False, False, True, False, False), True)


if __name__ == "__main__":
    unittest.main()
