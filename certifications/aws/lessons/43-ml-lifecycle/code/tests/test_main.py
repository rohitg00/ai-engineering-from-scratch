import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import next_stage


class LabTests(unittest.TestCase):
    def test_missing_data(self):
        self.assertEqual(next_stage(False, False, False, False, False), "prepare data")

    def test_not_trained(self):
        self.assertEqual(next_stage(True, False, False, False, False), "train")

    def test_not_evaluated(self):
        self.assertEqual(next_stage(True, True, False, False, False), "evaluate")

    def test_ready_to_deploy(self):
        self.assertEqual(next_stage(True, True, True, False, False), "deploy")

    def test_monitor(self):
        self.assertEqual(next_stage(True, True, True, True, False), "monitor")

    def test_drift(self):
        self.assertEqual(next_stage(True, True, True, True, True), "investigate drift")


if __name__ == "__main__":
    unittest.main()
