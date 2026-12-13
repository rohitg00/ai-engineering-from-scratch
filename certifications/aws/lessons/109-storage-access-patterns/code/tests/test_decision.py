import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class StorageAccessPatternsTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(1, 4194304, 64, 100, 256), True)

    def test_reject_2(self):
        self.assertIs(accepts(1, 4194304, 65, 100, 256), False)

    def test_reject_3(self):
        self.assertIs(accepts(1, 4096, 101, 100, 256), False)

    def test_accept_4(self):
        self.assertIs(accepts(2, 4194304, 100, 100, 256), True)

    def test_accept_5(self):
        self.assertIs(accepts(1, 2097152, 128, 128, 256), True)

    def test_reject_6(self):
        self.assertIs(accepts(2, 4194304, 200, 100, 256), False)


if __name__ == "__main__":
    unittest.main()
