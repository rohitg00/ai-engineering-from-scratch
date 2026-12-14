import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class KeyValueAndCacheTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(400, 20, 5, 100), True)

    def test_reject_2(self):
        self.assertIs(accepts(400, 40, 5, 100), False)

    def test_reject_3(self):
        self.assertIs(accepts(400, 10, 2, 100), False)

    def test_accept_4(self):
        self.assertIs(accepts(500, 20, 5, 100), True)

    def test_reject_5(self):
        self.assertIs(accepts(501, 20, 5, 100), False)

    def test_accept_6(self):
        self.assertIs(accepts(200, 50, 5, 100), True)


if __name__ == "__main__":
    unittest.main()
