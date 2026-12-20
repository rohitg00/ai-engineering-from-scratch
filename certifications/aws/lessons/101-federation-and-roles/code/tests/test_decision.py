import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class FederationAndRolesTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(True, True, False, 15), True)

    def test_reject_2(self):
        self.assertIs(accepts(False, True, False, 15), False)

    def test_reject_3(self):
        self.assertIs(accepts(True, False, False, 15), False)

    def test_reject_4(self):
        self.assertIs(accepts(True, True, True, 15), False)

    def test_reject_5(self):
        self.assertIs(accepts(True, True, False, 0), False)

    def test_accept_6(self):
        self.assertIs(accepts(True, True, False, 1), True)


if __name__ == "__main__":
    unittest.main()
