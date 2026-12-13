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

    def test_image_digest_is_required(self):
        self.plan.update({"image":"catalog:latest"})
        self.assertIn("image digest is required", validate(self.plan))

    def test_invocation_must_use_iam_and_distinct_identities(self):
        self.plan.update({"invokers":["allUsers"]})
        self.assertIn("invocation must use IAM and distinct identities", validate(self.plan))

    def test_lab_scaling_limits_are_outside_policy(self):
        self.plan.update({"max_instances":0})
        self.assertIn("lab scaling limits are outside policy", validate(self.plan))

    def test_budget_notifications_or_timebox_are_missing(self):
        self.plan.update({"budget_alerts":[]})
        self.assertIn("budget notifications or timebox are missing", validate(self.plan))

    def test_release_evidence_is_incomplete_or_out_of_order(self):
        self.plan.update({"events":["deployed","teardown-verified"]})
        self.assertIn("release evidence is incomplete or out of order", validate(self.plan))

    def test_teardown_inventory_is_incomplete(self):
        self.plan.update({"deleted":["service","alert","budget","caller-account","runtime-account"]})
        self.assertIn("teardown inventory is incomplete", validate(self.plan))
