"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/12-dynamic-model-routing-and-switching/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, route


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_hardcoded_model_choice_is_blocked(self):
        self.plan["source"] = "code"
        self.assertIn('model choice must come from managed configuration, not code', validate(self.plan))

    def test_unevaluated_entry_is_blocked(self):
        self.plan["models"][1]["eval_run"] = ""
        self.assertIn('medium-text-model has no evaluation run', validate(self.plan))

    def test_self_fallback_is_blocked(self):
        self.plan["models"][0]["fallback"] = "small-text-model"
        self.assertIn('small-text-model needs a different configured fallback', validate(self.plan))

    def test_disallowed_region_is_blocked(self):
        self.plan["models"][2]["region"] = "eu-west-1"
        self.assertIn('large-text-model is outside the allowed Regions', validate(self.plan))

    def test_unqualified_tier_is_blocked(self):
        self.plan["tiers"]["complex"] = 0.95
        self.assertIn('tier complex has no qualified model', validate(self.plan))

    def test_rollout_needs_alarm(self):
        self.plan["rollout"]["rollback_alarm"] = None
        self.assertIn('configuration rollout needs a rollback alarm', validate(self.plan))

    def test_router_picks_cheapest_qualified_model(self):
        self.assertEqual(route(self.plan, "simple"), "small-text-model")
        self.assertEqual(route(self.plan, "standard"), "medium-text-model")
        self.assertEqual(route(self.plan, "complex"), "large-text-model")

    def test_empty_rollback_alarm_is_flagged(self):
        self.plan["rollout"]["rollback_alarm"] = " "
        self.assertIn('configuration rollout needs a rollback alarm', validate(self.plan))


    def test_empty_tiers_are_blocked(self):
        self.plan["tiers"] = {}
        self.assertIn("define at least one routing tier", validate(self.plan))

    def test_empty_tiers_still_report_missing_alarm(self):
        self.plan["tiers"] = {}
        self.plan["rollout"]["rollback_alarm"] = None
        issues = validate(self.plan)
        self.assertIn("define at least one routing tier", issues)
        self.assertIn("configuration rollout needs a rollback alarm", issues)

    def test_null_rollout_reports_both_blockers(self):
        self.plan["tiers"] = {}
        self.plan["rollout"] = None
        self.assertEqual(validate(self.plan), ["define at least one routing tier", "configuration rollout needs a rollback alarm"])

if __name__ == "__main__":
    unittest.main()
