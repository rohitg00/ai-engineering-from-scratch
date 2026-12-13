"""Tests for the offline plan validator.

Lesson: certifications/google/lessons/43-networking-and-infrastructure-as-code/docs/en.md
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

    def test_public_ingress_is_not_allowed_for_this_internal_app(self):
        self.plan.update({"ingress":"0.0.0.0/0"})
        self.assertIn("public ingress is not allowed for this internal app", validate(self.plan))

    def test_firewall_must_target_the_app_on_port_443(self):
        self.plan.update({"port":22})
        self.assertIn("firewall must target the app on port 443", validate(self.plan))

    def test_review_the_infrastructure_plan_before_apply(self):
        self.plan.update({"reviewed":False})
        self.assertIn("review the infrastructure plan before apply", validate(self.plan))

    def test_explicit_approval_is_required_for_deletions(self):
        self.plan.update({"destructive_changes":1})
        self.assertIn("explicit approval is required for deletions", validate(self.plan))

    def test_overlapping_subnets(self):
        self.plan.update({"subnets":["10.40.0.0/24","10.40.0.128/25"]})
        self.assertIn("subnets are missing or overlap", validate(self.plan))

    def test_invalid_address(self):
        self.plan.update({"ingress":"not-a-cidr"})
        self.assertIn("invalid network prefix", validate(self.plan))


if __name__ == "__main__":
    unittest.main()
