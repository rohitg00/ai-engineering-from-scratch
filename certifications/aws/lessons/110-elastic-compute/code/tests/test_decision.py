import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class ElasticComputeTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(12, 16, 12, 10, 2), True)

    def test_reject_2(self):
        self.assertIs(accepts(13, 16, 12, 10, 3), False)

    def test_reject_3(self):
        self.assertIs(accepts(12, 11, 12, 10, 2), False)

    def test_reject_4(self):
        self.assertIs(accepts(12, 16, 12, 9, 2), False)

    def test_accept_5(self):
        self.assertIs(accepts(12, 16, 12, 12, 0), True)

    def test_accept_6(self):
        self.assertIs(accepts(10, 16, 12, 12, 0), True)


if __name__ == "__main__":
    unittest.main()
