import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import FIXTURE, evaluate


class LabTests(unittest.TestCase):
    def setUp(self):
        self.fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_reference_scenario(self):
        result = evaluate(self.fixture)
        self.assertEqual(result["action"], "investigate input drift")

    def test_sensitive_exposure_0(self):
        self.fixture["sensitive_exposure"] = True
        self.assertEqual(evaluate(self.fixture)["action"], "contain and escalate")

    def test_replay_mismatch_1(self):
        self.fixture["replay_mismatch"] = True
        self.assertEqual(evaluate(self.fixture)["action"], "repair training-serving skew")

    def test_labels_100(self):
        self.fixture["labels"] = 100
        self.assertEqual(evaluate(self.fixture)["action"], "investigate outcome regression")

    def test_input_distance_15(self):
        self.fixture["input_distance"] = 15
        self.assertEqual(evaluate(self.fixture)["action"], "continue monitoring")

    def test_quality_drop_0(self):
        self.fixture["quality_drop"] = 0
        self.assertEqual(evaluate(self.fixture)["action"], "investigate input drift")


if __name__ == "__main__":
    unittest.main()
