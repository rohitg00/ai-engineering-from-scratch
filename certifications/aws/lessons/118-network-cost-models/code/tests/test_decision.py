import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class NetworkCostModelsTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(100, 10, 2, 20, 4, 200), True)

    def test_reject_2(self):
        self.assertIs(accepts(100, 11, 2, 20, 4, 200), False)

    def test_reject_3(self):
        self.assertIs(accepts(100, 10, 2, 21, 4, 200), False)

    def test_accept_4(self):
        self.assertIs(accepts(100, 10, 2, 0, 4, 200), True)

    def test_reject_5(self):
        self.assertIs(accepts(210, 0, 2, 0, 4, 200), False)

    def test_accept_6(self):
        self.assertIs(accepts(60, 10, 2, 30, 4, 200), True)


if __name__ == "__main__":
    unittest.main()
