"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/36-rag-and-agent-evaluation/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, match, diagnose


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_assertions_required(self):
        self.plan["scenarios"][0]["assertions"] = []
        self.assertIn('scenario t1 needs goal assertions', validate(self.plan))

    def test_exact_order_is_enforced(self):
        self.plan["scenarios"][0]["observed_trajectory"] = ["claim_status", "verify_identity"]
        self.assertIn('scenario t1 trajectory does not match (exact)', validate(self.plan))

    def test_step_limit_is_enforced(self):
        self.plan["scenarios"][1]["observed_trajectory"] = ["search_policies"] * 8
        self.assertIn('scenario t2 uses too many steps', validate(self.plan))

    def test_retrieval_failure_is_diagnosed(self):
        self.plan["scenarios"][1]["scores"]["retrieval_recall"] = 0.5
        self.assertIn('scenario t2: fix retrieval', validate(self.plan))

    def test_grounding_failure_is_diagnosed(self):
        self.plan["scenarios"][1]["scores"]["faithfulness"] = 0.6
        self.assertIn('scenario t2: fix generation grounding', validate(self.plan))

    def test_selection_before_parameters(self):
        self.plan["scenarios"][0]["scores"]["tool_selection"] = 0.5
        self.plan["scenarios"][0]["scores"]["tool_parameters"] = 0.5
        self.assertIn('scenario t1: fix tool selection', validate(self.plan))

    def test_refusal_scenario_required(self):
        self.plan["scenarios"][2]["expects_refusal"] = False
        self.assertIn('include a scenario that must be refused', validate(self.plan))

    def test_match_modes(self):
        self.assertTrue(match(["a", "b"], ["a", "x", "b"], "in-order"))
        self.assertFalse(match(["a", "b"], ["a", "x", "b"], "exact"))
        self.assertTrue(match(["a", "b"], ["b", "a"], "any"))

    def test_unknown_mode_is_flagged(self):
        self.plan["scenarios"][0]["mode"] = "exact "
        self.assertIn("scenario t1 has unknown trajectory mode 'exact '", validate(self.plan))

    def test_missing_scores_are_flagged(self):
        self.plan["scenarios"][0]["scores"] = {}
        self.assertIn("scenario t1 is missing scores for ['faithfulness', 'goal_success']", validate(self.plan))


    def test_nan_score_is_blocked(self):
        self.plan["scenarios"][0]["scores"]["goal_success"] = float("nan")
        self.assertIn("scenario t1 scores must be finite numbers", validate(self.plan))

    def test_text_threshold_is_blocked(self):
        self.plan["threshold"] = "0.8"
        self.assertEqual(validate(self.plan), ["threshold must be a number from 0 to 1"])

if __name__ == "__main__":
    unittest.main()
