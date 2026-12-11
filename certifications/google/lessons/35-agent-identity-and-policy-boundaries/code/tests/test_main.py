import copy
import json
import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class IdentityBoundaryPolicyTests(unittest.TestCase):
    def setUp(self):
        self.policy = json.loads(main.ARTIFACT.read_text(encoding="utf-8"))

    def test_shipped_policy_passes(self):
        result = main.validate_security(self.policy)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["score"], 100)

    def test_primitive_editor_role_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["iam_roles"].append("roles/editor")
        result = main.validate_security(broken)
        self.assertEqual(result["status"], "blocked")

    def test_agent_only_auth_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["caller_authorization"]["mode"] = "agent_sa_only"
        result = main.validate_security(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_pab_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["pab_policy"]["enforced"] = False
        result = main.validate_security(broken)
        self.assertEqual(result["status"], "blocked")

    def test_disabled_vpc_sc_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["vpc_service_controls"]["enforced"] = False
        result = main.validate_security(broken)
        self.assertEqual(result["status"], "blocked")

    def test_missing_bigquery_in_vpc_sc_fails(self):
        broken = copy.deepcopy(self.policy)
        broken["vpc_service_controls"]["restricted_services"] = ["storage.googleapis.com"]
        result = main.validate_security(broken)
        self.assertEqual(result["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
