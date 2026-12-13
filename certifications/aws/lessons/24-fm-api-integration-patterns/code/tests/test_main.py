"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/24-fm-api-integration-patterns/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, recommend


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_sync_chat_is_flagged(self):
        self.plan["workloads"][0]["pattern"] = "sync"
        self.assertIn('workload chat should use streaming', validate(self.plan))

    def test_sync_backfill_is_flagged(self):
        self.plan["workloads"][3]["pattern"] = "sync"
        self.assertIn('workload backfill should use batch', validate(self.plan))

    def test_queue_needs_dlq(self):
        del self.plan["workloads"][2]["dead_letter_queue"]
        self.assertIn('workload summaries needs a dead-letter queue', validate(self.plan))

    def test_custom_retry_mode_is_flagged(self):
        self.plan["retry"]["mode"] = "none"
        self.assertIn('use SDK standard or adaptive retries with 2-10 attempts', validate(self.plan))

    def test_validation_retry_is_flagged(self):
        self.plan["retry"]["retry_on"].append("ValidationException")
        self.assertIn("do not retry ['ValidationException']", validate(self.plan))

    def test_short_timeout_is_flagged(self):
        self.plan["client_timeout_seconds"] = 10
        self.assertIn('client timeout is shorter than the longest expected generation', validate(self.plan))

    def test_tenant_quota_required(self):
        self.plan["per_tenant_quota"] = False
        self.assertIn('set per-tenant quotas at the API front door', validate(self.plan))

    def test_slow_service_call_is_queued(self):
        self.assertEqual(recommend({"waiting": "service", "expected_seconds": 30, "caller_timeout_seconds": 10}), "queue")

    def test_long_batch_job_does_not_need_client_timeout(self):
        for workload in self.plan["workloads"]:
            if workload.get("pattern") == "batch":
                workload["expected_seconds"] = 3600
        self.assertNotIn('client timeout is shorter than the longest expected generation', validate(self.plan))


    def test_missing_caller_timeout_is_blocked(self):
        del self.plan["workloads"][1]["caller_timeout_seconds"]
        self.assertIn("workload classify is missing timing fields", validate(self.plan))

    def test_null_expected_seconds_is_blocked(self):
        self.plan["workloads"][0]["expected_seconds"] = None
        self.assertIn("workload chat is missing timing fields", validate(self.plan))

    def test_unused_null_item_count_is_accepted(self):
        self.plan["workloads"][0]["items"] = None
        self.assertEqual(validate(self.plan), [])

    def test_missing_waiting_and_bad_timings_are_blocked(self):
        del self.plan["workloads"][0]["waiting"]
        self.assertIn("workload chat is missing timing fields", validate(self.plan))
        self.plan["workloads"][0]["waiting"] = "person"
        self.plan["workloads"][0]["expected_seconds"] = -1
        self.assertIn("workload chat is missing timing fields", validate(self.plan))
        self.plan["workloads"][0]["expected_seconds"] = 8
        self.plan["client_timeout_seconds"] = float("inf")
        self.assertEqual(len(validate(self.plan)), 1)

    def test_batch_only_plan_needs_no_client_timeout(self):
        self.plan["workloads"] = [w for w in self.plan["workloads"] if w["pattern"] == "batch"]
        del self.plan["client_timeout_seconds"]
        self.assertEqual(validate(self.plan), [])

    def test_queue_only_plan_with_null_durations_needs_timeout(self):
        self.plan["workloads"] = [w for w in self.plan["workloads"] if w["pattern"] == "queue"]
        for workload in self.plan["workloads"]:
            workload["expected_seconds"] = None
        del self.plan["client_timeout_seconds"]
        self.assertTrue(validate(self.plan))

if __name__ == "__main__":
    unittest.main()
