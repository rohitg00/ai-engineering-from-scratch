import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class BackupAndDisasterRecoveryTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(15, 60, 15, 60, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(16, 55, 15, 60, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(4, 61, 15, 60, True), False)

    def test_reject_4(self):
        self.assertIs(accepts(4, 59, 15, 60, False), False)

    def test_accept_5(self):
        self.assertIs(accepts(0, 42, 15, 60, True), True)

    def test_reject_6(self):
        self.assertIs(accepts(15, 1, 14, 60, True), False)


if __name__ == "__main__":
    unittest.main()
