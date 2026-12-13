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
        self.assertEqual(result["next_experiment"], "improve input throughput")
        self.assertEqual(result["within_budget"], True)

    def test_model_gib_20(self):
        self.fixture["model_gib"] = 20
        self.assertEqual(evaluate(self.fixture)["next_experiment"], "reduce memory or shard model")

    def test_input_rows_s_600(self):
        self.fixture["input_rows_s"] = 600
        self.assertEqual(evaluate(self.fixture)["next_experiment"], "benchmark data parallelism")

    def test_compute_rows_s_400(self):
        self.fixture["compute_rows_s"] = 400
        self.assertEqual(evaluate(self.fixture)["next_experiment"], "benchmark data parallelism")

    def test_trial_hours_3(self):
        self.fixture["trial_hours"] = 3
        self.assertEqual(evaluate(self.fixture)["within_budget"], False)

    def test_budget_11(self):
        self.fixture["budget"] = 11
        self.assertEqual(evaluate(self.fixture)["within_budget"], False)


if __name__ == "__main__":
    unittest.main()
