import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class TraceRegressionPolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_policy_passes(self):
        result = main.validate_policy(self.policy)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_missing_pii_redaction_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["telemetry_privacy"]["redact_pii_before_export"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_advisory_ci_gate_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["ci_gate"]["block_merge_on_regression"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_mcp_trace_propagation_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["tracing"]["propagate_traceparent_across"] = ["ADK"]
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unstripped_auth_headers_fail(self):
        broken = copy.deepcopy(self.policy)
        broken["telemetry_privacy"]["strip_auth_headers"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unanonymized_incident_replay_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["incident_loop"]["anonymize_before_saving_case"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
