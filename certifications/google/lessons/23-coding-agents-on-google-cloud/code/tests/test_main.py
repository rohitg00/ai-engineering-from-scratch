import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class CodingSandboxPolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_policy_is_approved(self):
        result = main.validate_policy(self.policy)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_unrestricted_egress_is_blocked(self):
        broken = copy.deepcopy(self.policy)
        broken["sandbox"]["allow_internet_egress"] = True
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_prod_credentials_mounted_is_blocked(self):
        broken = copy.deepcopy(self.policy)
        broken["sandbox"]["mount_prod_credentials"] = True
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")
        self.assertTrue(any("credentials" in f for f in result["findings"]))

    def test_missing_repro_test_gate_is_blocked(self):
        broken = copy.deepcopy(self.policy)
        broken["verification_gates"]["require_repro_test"] = False
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_unapproved_runtime_is_blocked(self):
        broken = copy.deepcopy(self.policy)
        broken["sandbox"]["runtime"] = "SharedJumpHost"
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")

    def test_admin_mcp_mode_is_blocked(self):
        broken = copy.deepcopy(self.policy)
        broken["mcp_servers"][0]["mode"] = "admin"
        result = main.validate_policy(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
