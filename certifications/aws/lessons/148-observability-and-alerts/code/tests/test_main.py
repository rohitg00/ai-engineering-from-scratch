import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import json

from main import alarm_state, emf, log_event, probe_action


class LessonTests(unittest.TestCase):
    def test_log_drops_secrets(self):
        event = json.loads(log_event("INFO", "m", requestId="r", Authorization="x", dbPassword="y"))
        self.assertEqual(set(event), {"level", "message", "requestId"})

    def test_emf_structure(self):
        record = emf("Orders", {"Service": "s"}, {"Latency": (12, "Milliseconds")}, 1)
        directive = record["_aws"]["CloudWatchMetrics"][0]
        self.assertEqual(directive["Namespace"], "Orders")
        self.assertEqual(directive["Dimensions"], [["Service"]])
        self.assertEqual(directive["Metrics"], [{"Name": "Latency", "Unit": "Milliseconds"}])
        self.assertEqual((record["Service"], record["Latency"]), ("s", 12))

    def test_alarm_m_of_n(self):
        self.assertEqual(alarm_state([6, 6, 0, 6, 0], 5, 3, 5), "ALARM")
        self.assertEqual(alarm_state([6, 6, 0, 0, 0], 5, 3, 5), "OK")

    def test_threshold_not_breached_when_equal(self):
        self.assertEqual(alarm_state([5, 5, 5], 5, 1, 3), "OK")

    def test_invalid_m_n(self):
        with self.assertRaises(ValueError):
            alarm_state([1], 0, 4, 3)

    def test_probes(self):
        self.assertEqual([probe_action(False, True), probe_action(True, False), probe_action(True, True)], ["restart", "hold traffic", "serve"])


    def test_nested_secrets_removed(self):
        record = json.loads(log_event("INFO", "m", requestId="r-1", request={"Authorization": "x", "path": "/o"}, items=[{"token": "t", "id": 1}]))
        self.assertEqual(record["request"], {"path": "/o"})
        self.assertEqual(record["items"], [{"id": 1}])
        self.assertEqual(record["requestId"], "r-1")
        self.assertEqual(json.loads(log_event("INFO", "responses", counts={200: 3, "other": 1}))["counts"], {"200": 3, "other": 1})
        with self.assertRaises(ValueError):
            log_event("INFO", "responses", counts={200: 3, "200": 1})

    def test_token_counts_survive_and_credentials_do_not(self):
        record = json.loads(log_event("INFO", "m", inputTokens=10, outputTokens=2, token="t", apiKey="k", sessionToken="s"))
        self.assertEqual(set(record), {"level", "message", "inputTokens", "outputTokens"})


if __name__ == "__main__":
    unittest.main()
