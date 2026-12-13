import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import data_event_gaps, diagnose_missing_logs, retention_days_short, trail_gaps

HEALTHY = {"logging_enabled": True, "bucket_policy_allows_service": True,
           "kms_encrypted": True, "key_policy_allows_service": True}


class LessonTests(unittest.TestCase):

    def test_complete_trail_has_no_gaps(self):
        trail = {"organization_trail": True, "multi_region": True, "log_file_validation": True, "kms_encrypted": True}
        self.assertEqual(trail_gaps(trail), [])

    def test_missing_validation_is_reported(self):
        trail = {"organization_trail": True, "multi_region": True, "kms_encrypted": True}
        self.assertEqual(len(trail_gaps(trail)), 1)
        self.assertIn("digest", trail_gaps(trail)[0])

    def test_data_event_gap(self):
        self.assertEqual(data_event_gaps(["b", "a"], ["b"]), ["a"])

    def test_stopped_logging_is_first(self):
        self.assertIn("stopped", diagnose_missing_logs({"bucket_policy_allows_service": False}))

    def test_key_policy_after_bucket_policy(self):
        state = dict(HEALTHY, key_policy_allows_service=False)
        self.assertIn("KMS key policy", diagnose_missing_logs(state))
        state["bucket_policy_allows_service"] = False
        self.assertIn("bucket policy", diagnose_missing_logs(state))

    def test_data_event_selection(self):
        state = dict(HEALTHY, event_type="data")
        self.assertIn("data events", diagnose_missing_logs(state))
        state["data_events_selected"] = True
        self.assertIn("healthy", diagnose_missing_logs(state))

    def test_retention(self):
        self.assertEqual(retention_days_short({"flow": 30, "trail": 400, "dns": 90}, 365), ["dns", "flow"])

    def test_customer_managed_key_only_when_required(self):
        trail = {"organization_trail": True, "multi_region": True, "log_file_validation": True}
        self.assertEqual(trail_gaps(trail, separate_decrypt_control=False), [])
        self.assertEqual(trail_gaps(trail), ["log objects are not encrypted with a customer managed key"])

if __name__ == "__main__":
    unittest.main()
