import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import can_delete_version, find_plaintext_secrets, object_lock_ready, rotation_due

BYPASS = {"bypass_governance": True, "sends_bypass_header": True}


class LessonTests(unittest.TestCase):

    def test_compliance_blocks_everyone(self):
        allowed, _ = can_delete_version({"mode": "COMPLIANCE", "retain_until": 10}, 5, BYPASS)
        self.assertFalse(allowed)

    def test_governance_bypass_needs_header(self):
        version = {"mode": "GOVERNANCE", "retain_until": 10}
        self.assertTrue(can_delete_version(version, 5, BYPASS)[0])
        self.assertFalse(can_delete_version(version, 5, {"bypass_governance": True})[0])

    def test_legal_hold_wins(self):
        version = {"mode": "GOVERNANCE", "retain_until": 0, "legal_hold": True}
        self.assertEqual(can_delete_version(version, 5, BYPASS), (False, "legal hold is on"))

    def test_expired_retention(self):
        self.assertTrue(can_delete_version({"mode": "COMPLIANCE", "retain_until": 10}, 10, {})[0])

    def test_versioning_required(self):
        self.assertEqual(object_lock_ready({"versioning": False}), "Object Lock requires S3 Versioning")

    def test_rotation(self):
        self.assertEqual(rotation_due({"rotation_enabled": False}, 1), "rotation not configured")
        self.assertEqual(rotation_due({"rotation_enabled": True, "last_rotated_day": 0, "rotation_days": 30}, 30), "current")

    def test_plaintext(self):
        found = find_plaintext_secrets({"db_password": "x", "region": "eu", "token": "arn:aws:secretsmanager:x"})
        self.assertEqual(found, ["db_password"])

    def test_secret_references_in_other_partitions(self):
        config = {"gov_token": "arn:aws-us-gov:secretsmanager:us-gov-west-1:111122223333:secret:t",
                  "api_token": "arn:aws:secretsmanager:eu-west-2:111122223333:secret:t",
                  "db_password": "arn:aws:s3:::not-a-secret"}
        self.assertEqual(find_plaintext_secrets(config), ["db_password"])

if __name__ == "__main__":
    unittest.main()
