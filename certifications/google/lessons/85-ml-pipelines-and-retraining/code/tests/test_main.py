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
        self.assertEqual(result["train"], True)
        self.assertEqual(result["promote"], True)

    def test_fresh_labels_99(self):
        self.fixture["fresh_labels"] = 99
        self.assertEqual(evaluate(self.fixture)["train"], False)

    def test_schema_valid_1(self):
        self.fixture["schema_valid"] = False
        self.assertEqual(evaluate(self.fixture)["train"], False)

    def test_parity_2(self):
        self.fixture["parity"] = False
        self.assertEqual(evaluate(self.fixture)["promote"], False)

    def test_candidate_passed_3(self):
        self.fixture["candidate_passed"] = False
        self.assertEqual(evaluate(self.fixture)["promote"], False)

    def test_approved_4(self):
        self.fixture["approved"] = False
        self.assertEqual(evaluate(self.fixture)["promote"], False)


if __name__ == "__main__":
    unittest.main()
