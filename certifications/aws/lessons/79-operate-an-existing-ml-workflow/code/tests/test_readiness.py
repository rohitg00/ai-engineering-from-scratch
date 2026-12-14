import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PACKET, evaluate


class ReadinessTests(unittest.TestCase):
    def setUp(self):
        self.packet = json.loads(DEFAULT_PACKET.read_text())

    def assert_pending(self, gate):
        result = evaluate(self.packet)
        self.assertEqual(result["pending"], [gate])
        self.assertEqual(result["disposition"], "review required")

    def test_complete_evidence_is_ready_for_review(self):
        result = evaluate(self.packet)
        self.assertEqual(result["disposition"], "ready for review")
        self.assertEqual(result["pending"], [])

    def test_empty_packet_has_all_gates_pending(self):
        result = evaluate({})
        self.assertEqual(result["disposition"], "review required")
        self.assertEqual(result["pending"], [
            "verified_dataset", "feature_parity", "artifact_lineage", "retrieval_freshness",
            "quality_floor", "canary_health", "read_only_tool", "rollback_ready",
        ])

    def test_missing_required_fields_leave_their_gate_pending(self):
        fields = {
            "data": {"snapshot": "verified_dataset", "split_leaks": "verified_dataset",
                     "feature_skew": "feature_parity", "approved_runbook": "retrieval_freshness",
                     "indexed_runbook": "retrieval_freshness"},
            "quality": {"recall": "quality_floor", "grounded_rate": "quality_floor"},
            "rollout": {"percent": "canary_health", "candidate_error_rate": "canary_health",
                        "baseline_error_rate": "canary_health"},
            "security": {"tool_actions": "read_only_tool", "write_denied": "read_only_tool"},
        }
        for section, expected in fields.items():
            for field, gate in expected.items():
                with self.subTest(section=section, field=field):
                    self.packet = json.loads(DEFAULT_PACKET.read_text())
                    del self.packet[section][field]
                    self.assert_pending(gate)

    def test_data_split_leak_blocks_the_release(self):
        self.packet["data"]["split_leaks"] = 1
        self.assert_pending("verified_dataset")

    def test_missing_artifact_version_blocks_the_release(self):
        del self.packet["candidate"]["prompt"]
        self.assert_pending("artifact_lineage")

    def test_stale_runbook_blocks_even_when_quality_is_high(self):
        self.packet["data"]["indexed_runbook"] = "manual-v1"
        self.assert_pending("retrieval_freshness")

    def test_low_recall_blocks(self):
        self.packet["quality"]["recall"] = 0.89
        self.assert_pending("quality_floor")

    def test_candidate_error_regression_blocks(self):
        self.packet["rollout"]["candidate_error_rate"] = 0.04
        self.assert_pending("canary_health")

    def test_write_access_is_not_allowed(self):
        self.packet["security"]["tool_actions"].append("UpdateWorkOrder")
        self.assert_pending("read_only_tool")

    def test_incomplete_rollback_blocks(self):
        del self.packet["rollback"]["versions"]["index"]
        self.assert_pending("rollback_ready")

    def test_missing_rollback_evidence_blocks(self):
        for parent, key in ((None, "rollback"), ("rollback", "restore_tested"), ("rollback", "versions")):
            with self.subTest(key=key):
                self.packet = json.loads(DEFAULT_PACKET.read_text())
                del (self.packet if parent is None else self.packet[parent])[key]
                self.assert_pending("rollback_ready")


if __name__ == "__main__":
    unittest.main()
