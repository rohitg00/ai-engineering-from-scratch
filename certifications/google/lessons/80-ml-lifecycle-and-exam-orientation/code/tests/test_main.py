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
        self.assertEqual(result["quality"], True)
        self.assertEqual(result["latency"], True)
        self.assertEqual(result["slice_coverage"], True)

    def test_candidate_73(self):
        self.fixture["candidate"] = 73
        self.assertEqual(evaluate(self.fixture)["quality"], False)

    def test_baseline_85(self):
        self.fixture["baseline"] = 85
        self.assertEqual(evaluate(self.fixture)["quality"], False)

    def test_latency_ms_50(self):
        self.fixture["latency_ms"] = 50
        self.assertEqual(evaluate(self.fixture)["latency"], True)

    def test_latency_ms_51(self):
        self.fixture["latency_ms"] = 51
        self.assertEqual(evaluate(self.fixture)["latency"], False)

    def test_observed_slices_4(self):
        self.fixture["observed_slices"] = ["central"]
        self.assertEqual(evaluate(self.fixture)["slice_coverage"], False)


if __name__ == "__main__":
    unittest.main()
