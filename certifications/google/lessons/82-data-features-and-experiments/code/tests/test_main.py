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
        self.assertEqual(result["value"], 4)
        self.assertEqual(result["reproducible"], True)

    def test_as_of_11(self):
        self.fixture["as_of"] = 11
        self.assertEqual(evaluate(self.fixture)["value"], 8)

    def test_as_of_7(self):
        self.fixture["as_of"] = 7
        self.assertEqual(evaluate(self.fixture)["value"], None)

    def test_as_of_12(self):
        self.fixture["as_of"] = 12
        self.assertEqual(evaluate(self.fixture)["value"], 9)

    def test_features_3(self):
        self.fixture["features"] = []
        self.assertEqual(evaluate(self.fixture)["value"], None)

    def test_run_4(self):
        self.fixture["run"] = {"dataset":"v4"}
        self.assertEqual(evaluate(self.fixture)["reproducible"], False)


if __name__ == "__main__":
    unittest.main()
