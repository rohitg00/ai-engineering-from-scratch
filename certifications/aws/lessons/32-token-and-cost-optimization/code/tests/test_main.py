"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/32-token-and-cost-optimization/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, request_cost, monthly_cost, effective_hit_rate


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_timestamp_before_cache_point_is_flagged(self):
        self.plan["prompt_layout"] = ["timestamp", "system", "tools", "cache_point", "history", "retrieved", "user"]
        self.assertIn('variable content must come after the cache point', validate(self.plan))

    def test_long_history_needs_summary(self):
        self.plan["context"]["history_turns"] = 20
        self.plan["context"]["summarize_history"] = False
        self.assertIn('summarize history beyond 8 turns', validate(self.plan))

    def test_output_cap_required(self):
        self.plan["context"]["max_output_tokens"] = 0
        self.assertIn('cap output tokens', validate(self.plan))

    def test_cheaper_model_needs_quality(self):
        self.plan["cheaper_model"]["eval_score"] = 0.7
        self.assertIn('cheaper model fails the quality threshold', validate(self.plan))

    def test_caching_off_breaks_budget(self):
        self.plan["caching"]["enabled"] = False
        self.assertIn('estimated 6732 USD exceeds the monthly budget', validate(self.plan))

    def test_missing_cache_point_loses_savings(self):
        self.plan["prompt_layout"].remove("cache_point")
        issues = validate(self.plan)
        self.assertIn('place a cache point after the static prefix', issues)
        self.assertIn('estimated 6732 USD exceeds the monthly budget', issues)

    def test_variable_prefix_gets_no_cache_hits(self):
        self.plan["prompt_layout"] = ["timestamp", "system", "tools", "cache_point", "history", "retrieved", "user"]
        self.assertEqual(effective_hit_rate(self.plan), 0.0)
        self.assertIn('estimated 7677 USD exceeds the monthly budget', validate(self.plan))

    def test_only_prefix_tokens_are_discounted(self):
        self.plan["prompt_layout"] = ["system", "cache_point", "tools", "history", "retrieved", "timestamp", "user"]
        self.assertIn('estimated 4612 USD exceeds the monthly budget', validate(self.plan))

    def test_hit_rate_outside_unit_range_is_flagged(self):
        self.plan["caching"]["hit_rate"] = 1.5
        self.assertIn('cache hit rate must be between 0 and 1', validate(self.plan))

    def test_budget_alert_required(self):
        self.plan["budget_alert"] = False
        self.assertIn('set an AWS Budgets alert', validate(self.plan))

    def test_caching_reduces_cost(self):
        base = request_cost(self.plan)
        self.plan["caching"]["enabled"] = False
        self.assertGreater(request_cost(self.plan), base)

    def test_variable_prefix_is_billed_as_cache_write(self):
        self.plan["caching"]["enabled"] = False
        uncached = request_cost(self.plan)
        self.plan["caching"]["enabled"] = True
        self.plan["prompt_layout"] = ["system", "tools", "retrieved", "cache_point", "history", "timestamp", "user"]
        self.assertGreater(request_cost(self.plan), uncached)


    def test_negative_output_cap_is_blocked(self):
        self.plan["context"]["max_output_tokens"] = -1
        self.assertIn("cap output tokens", validate(self.plan))

    def test_duplicate_layout_part_is_blocked(self):
        self.plan["prompt_layout"].insert(0, self.plan["prompt_layout"][0])
        self.assertIn("list each prompt part once in the layout", validate(self.plan))

    def test_nan_cap_and_negative_traffic_are_blocked(self):
        self.plan["context"]["max_output_tokens"] = float("nan")
        self.assertIn("cap output tokens", validate(self.plan))
        self.plan["context"]["max_output_tokens"] = 500
        self.plan["requests_per_month"] = -300000
        self.assertIn("requests_per_month must be a nonnegative number", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
