"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/25-model-deployment-and-capacity/docs/en.md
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

    def test_pilot_on_provisioned_is_flagged(self):
        self.plan["workloads"][2]["option"] = "provisioned"
        self.assertIn('workload pilot should use standard', validate(self.plan))

    def test_background_on_priority_is_flagged(self):
        self.plan["workloads"][3]["option"] = "priority"
        self.assertIn('workload eval-runs should use flex', validate(self.plan))

    def test_archive_should_batch(self):
        self.plan["workloads"][4]["option"] = "standard"
        self.assertIn('workload archive should use batch', validate(self.plan))

    def test_headroom_required(self):
        self.plan["workloads"][0]["peak_tpm"] = 95000
        self.assertIn('workload support-chat needs 20% headroom over peak', validate(self.plan))

    def test_term_required(self):
        self.plan["workloads"][0]["term"] = "3-year"
        self.assertIn('workload support-chat needs a valid commitment term', validate(self.plan))

    def test_smaller_model_needs_eval(self):
        self.plan["workloads"][2]["smaller_model_eval"] = ""
        self.assertIn('workload pilot must evaluate the smaller model before switching', validate(self.plan))

    def test_custom_model_needing_provisioned_is_detected(self):
        self.assertEqual(recommend({"custom_model": True, "custom_requires_provisioned": True, "interactive": True}), "provisioned")

    def test_short_busy_day_uses_standard(self):
        self.assertEqual(recommend({"interactive": True, "busy_hours_per_day": 4, "steady": True}), "standard")

    def test_missing_capacity_values_are_flagged(self):
        workload = next(w for w in self.plan["workloads"] if w.get("option") == "provisioned")
        del workload["peak_tpm"], workload["provisioned_tpm"]
        self.assertIn(f'workload {workload["id"]} needs peak and provisioned TPM values', validate(self.plan))


    def test_missing_interactive_flag_is_blocked(self):
        name = self.plan["workloads"][0]["id"]
        del self.plan["workloads"][0]["interactive"]
        self.assertIn(f"workload {name} needs a true or false interactive flag", validate(self.plan))

    def test_text_busy_hours_are_blocked(self):
        name = self.plan["workloads"][0]["id"]
        self.plan["workloads"][0]["busy_hours_per_day"] = "16"
        self.assertIn(f"workload {name} needs numeric turnaround_hours and busy_hours_per_day", validate(self.plan))

    def test_unused_null_turnaround_is_accepted(self):
        self.plan["workloads"][0]["turnaround_hours"] = None
        self.assertEqual(validate(self.plan), [])

    def test_out_of_range_hours_are_blocked(self):
        for index, field, value in ((3, "turnaround_hours", -1), (0, "busy_hours_per_day", 25)):
            plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))
            plan["workloads"][index][field] = value
            name = plan["workloads"][index]["id"]
            self.assertIn(f"workload {name} needs numeric turnaround_hours and busy_hours_per_day", validate(plan))

if __name__ == "__main__":
    unittest.main()
