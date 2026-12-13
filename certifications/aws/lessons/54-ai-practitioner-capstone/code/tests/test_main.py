import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import decision


class LabTests(unittest.TestCase):
    def test_ready_pilot(self):
        self.assertEqual(decision(True, 0, True, True), "ship pilot")

    def test_unauthorized_data(self):
        self.assertEqual(decision(False, 0, True, True), "stop")

    def test_critical_miss(self):
        self.assertEqual(decision(True, 1, True, True), "stop")

    def test_objective_not_met(self):
        self.assertEqual(decision(True, 0, False, True), "review")

    def test_owner_not_signed(self):
        self.assertEqual(decision(True, 0, True, False), "review")


if __name__ == "__main__":
    unittest.main()
