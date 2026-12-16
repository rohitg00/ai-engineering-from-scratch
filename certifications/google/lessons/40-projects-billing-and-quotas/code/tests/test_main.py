"""Tests for the offline plan validator.

Lesson: certifications/google/lessons/40-projects-billing-and-quotas/docs/en.md
"""

import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_wrong_folder(self):
        self.plan.update({"folder":"production"})
        self.assertIn("wrong folder", validate(self.plan))

    def test_billing_link(self):
        self.plan.update({"billing_account":""})
        self.assertIn("billing link", validate(self.plan))

    def test_budget_notifications(self):
        self.plan.update({"alerts_percent":[100]})
        self.assertIn("budget notifications", validate(self.plan))

    def test_billing_export(self):
        self.plan.update({"billing_export":False})
        self.assertIn("billing export", validate(self.plan))

    def test_api_enablement(self):
        self.plan.update({"apis":["run.googleapis.com"]})
        self.assertIn("API enablement", validate(self.plan))

    def test_regional_availability(self):
        self.plan.update({"regional_support":False})
        self.assertIn("regional availability", validate(self.plan))

    def test_quota_headroom(self):
        self.plan.update({"requested":9})
        self.assertIn("quota headroom", validate(self.plan))

    def test_missing_current_quota_usage(self):
        del self.plan["used"]
        self.assertIn("current quota usage is required", validate(self.plan))

    def test_invalid_quota_values(self):
        for field, value in (("used", -4), ("requested", "5"), ("quota", True)):
            with self.subTest(field=field, value=value):
                self.assertIn("quota values must be nonnegative numbers", validate({**self.plan, field: value}))

    def test_operational_baseline(self):
        self.plan.update({"inventory":False})
        self.assertIn("operational baseline", validate(self.plan))


if __name__ == "__main__":
    unittest.main()
