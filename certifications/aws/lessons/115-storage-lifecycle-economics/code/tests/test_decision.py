import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class StorageLifecycleEconomicsTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(40, 25, 4, 0, 70, 1, 2), True)

    def test_reject_2(self):
        self.assertIs(accepts(40, 25, 4, 5, 70, 1, 2), False)

    def test_reject_3(self):
        self.assertIs(accepts(20, 5, 1, 0, 70, 3, 2), False)

    def test_accept_4(self):
        self.assertIs(accepts(40, 25, 5, 0, 70, 2, 2), True)

    def test_reject_5(self):
        self.assertIs(accepts(40, 25, 6, 0, 70, 2, 2), False)

    def test_accept_6(self):
        self.assertIs(accepts(20, 5, 1, 0, 70, 2, 2), True)


if __name__ == "__main__":
    unittest.main()
