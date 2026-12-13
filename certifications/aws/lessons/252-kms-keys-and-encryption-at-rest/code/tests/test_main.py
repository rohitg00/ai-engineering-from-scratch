import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import can_decrypt_after, choose_key, deletion_window_valid, key_policy_allows


class LessonTests(unittest.TestCase):

    def test_default_managed_key(self):
        self.assertEqual(choose_key({}), "AWS managed key")

    def test_cross_account_needs_customer_key(self):
        self.assertEqual(choose_key({"cross_account": True}), "customer managed key")

    def test_hsm_and_external(self):
        self.assertEqual(choose_key({"single_tenant_hsm": True}), "AWS CloudHSM")
        self.assertEqual(choose_key({"keys_outside_aws": True, "single_tenant_hsm": True}), "external key store")

    def test_key_policy_must_delegate(self):
        policy = {"allow": {}, "delegate_to_iam": False, "iam_allowed": {"Decrypt": {"admin"}}}
        self.assertFalse(key_policy_allows(policy, "admin", "Decrypt"))
        policy["delegate_to_iam"] = True
        self.assertTrue(key_policy_allows(policy, "admin", "Decrypt"))

    def test_key_policy_deny(self):
        policy = {"allow": {"Decrypt": {"r"}}, "deny": {"Decrypt": {"r"}}}
        self.assertFalse(key_policy_allows(policy, "r", "Decrypt"))

    def test_deletion_window(self):
        self.assertTrue(deletion_window_valid(7))
        self.assertTrue(deletion_window_valid(30))
        self.assertFalse(deletion_window_valid(31))

    def test_decrypt_after_events(self):
        self.assertTrue(can_decrypt_after("rotation", "aws"))
        self.assertFalse(can_decrypt_after("imported material expired", "imported"))
        self.assertFalse(can_decrypt_after("key deleted", "aws"))

    def test_iam_grant_is_per_operation(self):
        policy = {"allow": {}, "delegate_to_iam": True, "iam_allowed": {"Decrypt": {"admin"}}}
        self.assertTrue(key_policy_allows(policy, "admin", "Decrypt"))
        self.assertFalse(key_policy_allows(policy, "admin", "ScheduleKeyDeletion"))

if __name__ == "__main__":
    unittest.main()
