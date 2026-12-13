import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import accepts


class QueuesEventsAndWorkflowsTests(unittest.TestCase):
    def test_accept_1(self):
        self.assertIs(accepts(61, 60, True, True), True)

    def test_reject_2(self):
        self.assertIs(accepts(60, 60, True, True), False)

    def test_reject_3(self):
        self.assertIs(accepts(30, 60, True, True), False)

    def test_reject_4(self):
        self.assertIs(accepts(61, 60, False, True), False)

    def test_reject_5(self):
        self.assertIs(accepts(61, 60, True, False), False)

    def test_accept_6(self):
        self.assertIs(accepts(120, 60, True, True), True)


if __name__ == "__main__":
    unittest.main()
