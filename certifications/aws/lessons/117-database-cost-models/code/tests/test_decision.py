import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class DatabaseCostModelsTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(50, 10, 3, 20, 100), True)

    def test_reject_2(self):
        self.assertIs(accepts(50, 11, 3, 20, 100), False)

    def test_accept_3(self):
        self.assertIs(accepts(75, 0, 3, 20, 100), True)

    def test_reject_4(self):
        self.assertIs(accepts(85, 0, 3, 20, 100), False)

    def test_accept_5(self):
        self.assertIs(accepts(0, 20, 3, 10, 100), True)

    def test_reject_6(self):
        self.assertIs(accepts(40, 5, 6, 31, 100), False)


if __name__ == "__main__":
    unittest.main()
