import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class GovernanceAuditPolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_policy_passes(self):
        result = main.validate_governance(self.policy)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_unbound_hitl_approval_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["hitl_approvals"]["payload_hash_bound"] = False
        result = main.validate_governance(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_data_access_logs_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["audit_logs"]["data_access_enabled"] = False
        result = main.validate_governance(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unlocked_audit_retention_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["audit_logs"]["retention_lock_enabled"] = False
        result = main.validate_governance(broken)
        self.assertEqual(result["status"], "blocked")

    def test_slow_kill_switch_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["kill_switch"]["max_activation_seconds"] = 900
        result = main.validate_governance(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_registry_owner_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["registry_governance"]["owner_team"] = ""
        result = main.validate_governance(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
