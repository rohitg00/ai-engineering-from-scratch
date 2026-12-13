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
        self.assertEqual(result["decision"], "promote")
        self.assertEqual(result["traceable"], True)
        self.assertEqual(result["quality"], True)
        self.assertEqual(result["reversible"], True)

    def test_snapshot_0(self):
        self.fixture["snapshot"] = ""
        self.assertEqual(evaluate(self.fixture)["decision"], "hold")

    def test_missing_candidate(self):
        del self.fixture["candidate"]
        result = evaluate(self.fixture)
        self.assertEqual(result["decision"], "hold")
        self.assertFalse(result["reversible"])

    def test_failed_canary_without_candidate_escalates(self):
        del self.fixture["candidate"]
        self.fixture["canary_healthy"] = False
        self.assertEqual(evaluate(self.fixture)["decision"], "declare incident")

    def test_worst_slice_69(self):
        self.fixture["worst_slice"] = 69
        self.assertEqual(evaluate(self.fixture)["decision"], "hold")

    def test_canary_healthy_2(self):
        self.fixture["canary_healthy"] = False
        self.assertEqual(evaluate(self.fixture)["decision"], "rollback")

    def test_fallback_v2(self):
        self.fixture["fallback"] = "v2"
        self.assertEqual(evaluate(self.fixture)["reversible"], False)

    def test_access_reviewed_4(self):
        self.fixture["access_reviewed"] = False
        self.assertEqual(evaluate(self.fixture)["decision"], "hold")


if __name__ == "__main__":
    unittest.main()
