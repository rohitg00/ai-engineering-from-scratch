import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class ScalingAndLoadDistributionTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(80, 5, 100, 4), True)

    def test_reject_2(self):
        self.assertIs(accepts(81, 5, 100, 4), False)

    def test_accept_3(self):
        self.assertIs(accepts(120, 5, 100, 6), True)

    def test_reject_4(self):
        self.assertIs(accepts(120, 5, 100, 5), False)

    def test_accept_5(self):
        self.assertIs(accepts(20, 5, 120, 1), True)

    def test_reject_6(self):
        self.assertIs(accepts(100, 5, 50, 4), False)

    def test_workers_cannot_pool_leftover_time(self):
        self.assertIs(accepts(4, 5, 12, 2), True)
        self.assertIs(accepts(5, 5, 13, 2), False)


if __name__ == "__main__":
    unittest.main()
