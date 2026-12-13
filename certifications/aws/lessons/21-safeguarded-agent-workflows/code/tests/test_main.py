"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/21-safeguarded-agent-workflows/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, replay


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_iteration_cap_required(self):
        self.plan["limits"]["max_iterations"] = 0
        self.assertIn('set an iteration cap between 1 and 20', validate(self.plan))

    def test_timeouts_required(self):
        del self.plan["limits"]["tool_timeout_seconds"]
        self.assertIn('set workflow and tool timeouts', validate(self.plan))

    def test_permissions_boundary_required(self):
        self.plan["permissions_boundary"] = ""
        self.assertIn('attach a permissions boundary to the agent role', validate(self.plan))

    def test_approval_needs_expiry(self):
        self.plan["approval"]["issue_refund"]["wait_timeout_seconds"] = 0
        self.assertIn('approval for issue_refund needs an expiry', validate(self.plan))

    def test_write_tool_must_be_idempotent(self):
        self.plan["idempotent_tools"] = []
        self.assertIn('write tool issue_refund must be idempotent', validate(self.plan))

    def test_unapproved_refund_is_blocked(self):
        del self.plan["trace"][2]["approved_by"]
        self.assertIn('issue_refund above 500 needs approval', validate(self.plan))

    def test_unlisted_tool_is_blocked(self):
        self.plan["trace"][1]["tool"] = "delete_policy"
        self.assertIn('tool delete_policy is not allowlisted', validate(self.plan))

    def test_repeated_call_is_blocked(self):
        self.plan["trace"].insert(1, dict(self.plan["trace"][0]))
        self.assertIn('repeated identical tool call', validate(self.plan))

    def test_token_budget_is_enforced(self):
        self.plan["limits"]["token_budget"] = 4000
        self.assertIn('token budget exceeded', validate(self.plan))

    def test_negative_timeouts_are_flagged(self):
        self.plan["limits"]["workflow_timeout_seconds"] = -1
        self.assertIn('set workflow and tool timeouts', validate(self.plan))

    def test_missing_token_budget_does_not_crash(self):
        del self.plan["limits"]["token_budget"]
        self.assertIn('define token_budget before replaying the trace', validate(self.plan))


    def test_write_tool_without_approval_and_negative_tokens_are_blocked(self):
        self.plan["write_tools"].append("cancel_order")
        self.plan["idempotent_tools"].append("cancel_order")
        self.plan["trace"][0]["tokens"] = -5000
        issues = validate(self.plan)
        self.assertIn("write tool cancel_order needs an approval rule", issues)
        self.assertIn("every trace step needs a nonnegative integer token count", issues)

    def test_step_without_tokens_is_blocked(self):
        del self.plan["trace"][0]["tokens"]
        self.assertEqual(validate(self.plan), ["every trace step needs a nonnegative integer token count"])

    def test_nan_approval_threshold_is_blocked(self):
        self.plan["approval"]["issue_refund"]["threshold"] = float("nan")
        self.assertIn("approval for issue_refund needs a nonnegative threshold", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
