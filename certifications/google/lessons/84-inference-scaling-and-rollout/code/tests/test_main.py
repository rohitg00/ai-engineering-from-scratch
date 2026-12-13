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
        self.assertEqual(result["replica_floor"], 3)
        self.assertEqual(result["promote"], True)

    def test_peak_rps_160(self):
        self.fixture["peak_rps"] = 160
        self.assertEqual(evaluate(self.fixture)["replica_floor"], 2)

    def test_peak_rps_161(self):
        self.fixture["peak_rps"] = 161
        self.assertEqual(evaluate(self.fixture)["replica_floor"], 3)

    def test_exact_capacity_with_high_headroom(self):
        self.fixture.update(headroom_pct=90, peak_rps=30, replicas=3)
        result = evaluate(self.fixture)
        self.assertEqual(result["replica_floor"], 3)
        self.assertTrue(result["promote"])

    def test_replicas_2(self):
        self.fixture["replicas"] = 2
        self.assertEqual(evaluate(self.fixture)["promote"], False)

    def test_p95_ms_101(self):
        self.fixture["p95_ms"] = 101
        self.assertEqual(evaluate(self.fixture)["promote"], False)

    def test_schema_parity_4(self):
        self.fixture["schema_parity"] = False
        self.assertEqual(evaluate(self.fixture)["promote"], False)


if __name__ == "__main__":
    unittest.main()
