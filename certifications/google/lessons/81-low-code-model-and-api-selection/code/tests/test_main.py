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
        self.assertEqual(result["route"], "BigQuery ML")

    def test_warehouse_sql_0(self):
        self.fixture["warehouse_sql"] = False
        self.assertEqual(evaluate(self.fixture)["route"], "compare supported AutoML objectives")

    def test_labeled_1(self):
        self.fixture["labeled"] = False
        self.assertEqual(evaluate(self.fixture)["route"], "collect training targets")

    def test_task_extract(self):
        self.fixture["task"] = "extract"
        self.assertEqual(evaluate(self.fixture)["route"], "Document AI")

    def test_task_translate(self):
        self.fixture["task"] = "translate"
        self.assertEqual(evaluate(self.fixture)["route"], "Translation")

    def test_task_generate(self):
        self.fixture["task"] = "generate"
        self.assertEqual(evaluate(self.fixture)["route"], "Model Garden evaluation")


if __name__ == "__main__":
    unittest.main()
