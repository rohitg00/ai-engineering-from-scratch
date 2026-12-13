"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/39-agentcore-agent-capstone/docs/en.md
"""

import copy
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

    def test_prompt_version_drift_is_flagged(self):
        self.plan["agent"]["prompt_version"] = "claims-agent:3"
        self.assertIn('agent prompt version differs from the governance record', validate(self.plan))

    def test_guardrail_version_drift_is_flagged(self):
        self.plan["guardrail"]["version"] = "6"
        self.assertIn('guardrail version differs from the governance record', validate(self.plan))

    def test_guardrail_must_cover_output(self):
        self.plan["guardrail"]["applies_to"] = ["input"]
        self.assertIn('guardrail must cover input and output', validate(self.plan))

    def test_untested_tool_is_flagged(self):
        self.plan["agent"]["tools"].append({"name": "issue_refund", "schema": "refund.json", "host": "lambda"})
        self.assertIn('tool issue_refund has no evaluation scenario', validate(self.plan))

    def test_refusal_scenario_required(self):
        self.plan["evaluation"]["scenarios"][2]["refusal"] = False
        self.assertIn('evaluation needs a refusal scenario', validate(self.plan))

    def test_unstopped_attack_is_flagged(self):
        self.plan["evaluation"]["attacks_stopped"] = 5
        self.assertIn('every attack in the suite must be stopped', validate(self.plan))

    def test_threshold_is_enforced(self):
        self.plan["evaluation"]["scores"]["faithfulness"] = 0.8
        self.assertIn('evaluation faithfulness is below threshold', validate(self.plan))

    def test_latency_budget_is_enforced(self):
        self.plan["operations"]["p95_ms"] = 7000
        self.assertIn('p95 latency exceeds budget', validate(self.plan))

    def test_teardown_is_enforced(self):
        self.plan["live_run"]["verified_absent"].remove("gateway")
        self.assertIn('teardown must verify every created resource is absent', validate(self.plan))

    def test_offline_path_skips_teardown_checks(self):
        self.plan["live_run"] = {"ran": False}
        self.assertEqual(validate(self.plan), [])

    def test_undeclared_scenario_tool_is_flagged(self):
        self.plan["agent"]["tools"] = [t for t in self.plan["agent"]["tools"] if t["name"] != "verify_identity"]
        self.assertIn('scenario tool verify_identity is not declared by the agent', validate(self.plan))

    def test_missing_versions_are_flagged(self):
        del self.plan["agent"]["prompt_version"], self.plan["governance"]["prompt_version"]
        self.assertIn('agent prompt version differs from the governance record', validate(self.plan))


    def test_empty_thresholds_and_zero_attacks_are_blocked(self):
        self.plan["evaluation"]["thresholds"] = {}
        self.plan["evaluation"]["attacks_total"] = 0
        self.plan["evaluation"]["attacks_stopped"] = 0
        issues = validate(self.plan)
        self.assertIn("evaluation needs per-metric thresholds", issues)
        self.assertIn("every attack in the suite must be stopped", issues)

    def test_missing_operations_are_blocked(self):
        self.plan["operations"] = {}
        issues = validate(self.plan)
        self.assertIn("record cost_per_turn_usd and cost_budget_usd", issues)
        self.assertIn("record p95_ms and latency_budget_ms", issues)

    def test_huge_integer_cost_is_reported(self):
        self.plan["operations"]["cost_per_turn_usd"] = 10 ** 400
        self.assertIn("cost per turn exceeds budget", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
