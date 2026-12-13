import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import account_baseline_gaps, effective_declarative, scp_allows

PATH = ["root", "ou", "acct"]


class LessonTests(unittest.TestCase):

    def test_default_full_access(self):
        self.assertTrue(scp_allows(PATH, {}, "s3:GetObject")[0])

    def test_deny_at_ou(self):
        self.assertEqual(scp_allows(PATH, {"ou": {"allow": {"*"}, "deny": {"x"}}}, "x"), (False, "denied at ou"))

    def test_allow_list_must_include_action(self):
        result = scp_allows(PATH, {"root": {"allow": {"s3:*"}}}, "ec2:RunInstances")
        self.assertEqual(result, (False, "not allowed at root"))

    def test_management_account_unaffected(self):
        self.assertTrue(scp_allows(PATH, {"ou": {"deny": {"x"}}}, "x", is_management_account=True)[0])

    def test_baseline_clean(self):
        account = {"security_services_delegated": True, "ai_opt_out": True}
        self.assertEqual(account_baseline_gaps(account), [])

    def test_baseline_management_workloads(self):
        account = {"role": "management", "workloads": True, "security_services_delegated": True, "ai_opt_out": True}
        self.assertEqual(account_baseline_gaps(account), ["workloads run in the management account"])

    def test_declarative_inheritance(self):
        policies = {"root": {"a": "1", "b": "1"}, "acct": {"b": "2"}}
        self.assertEqual(effective_declarative(PATH, policies), {"a": "1", "b": "2"})


    def test_service_wildcard_allow(self):
        scps = {"root": {"allow": {"s3:*"}}}
        self.assertTrue(scp_allows(PATH, scps, "s3:GetObject")[0])
        self.assertEqual(scp_allows(PATH, scps, "ec2:RunInstances"), (False, "not allowed at root"))

    def test_service_wildcard_deny(self):
        scps = {"ou": {"allow": {"*"}, "deny": {"organizations:*"}}}
        self.assertEqual(scp_allows(PATH, scps, "organizations:LeaveOrganization"), (False, "denied at ou"))

    def test_action_matching_ignores_case(self):
        scps = {"root": {"deny": {"s3:GetObject"}, "allow": {"*"}}}
        self.assertFalse(scp_allows(PATH, scps, "s3:getobject")[0])
        self.assertFalse(scp_allows(PATH, scps, "s3:GetObject")[0])

    def test_root_credential_check_skips_management_account(self):
        account = {"role": "management", "root_credentials_present": True,
                   "security_services_delegated": True, "ai_opt_out": True}
        self.assertEqual(account_baseline_gaps(account), [])
        self.assertEqual(account_baseline_gaps(dict(account, role="member")),
                         ["member account still has root user credentials"])

if __name__ == "__main__":
    unittest.main()
