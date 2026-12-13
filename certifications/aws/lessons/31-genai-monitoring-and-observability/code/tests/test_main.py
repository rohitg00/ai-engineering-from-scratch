"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/31-genai-monitoring-and-observability/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, firing


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_missing_quality_alarm_is_flagged(self):
        self.plan["alarms"] = self.plan["alarms"][:4]
        self.plan["samples"] = self.plan["samples"][:1]
        self.assertIn("add alarms for ['quality']", validate(self.plan))

    def test_log_fields_required(self):
        self.plan["log_fields"].remove("prompt_version")
        self.assertIn("logs must carry ['guardrail_version', 'model_id', 'prompt_version', 'request_id', 'session_id']", validate(self.plan))

    def test_per_step_tracing_required(self):
        self.plan["tracing"]["per_step"] = False
        self.assertIn('trace each model, retrieval, tool, and guardrail step', validate(self.plan))

    def test_encrypted_logging_required(self):
        self.plan["invocation_logging"]["kms"] = False
        self.assertIn('enable encrypted model invocation logging', validate(self.plan))

    def test_scheduled_eval_required(self):
        self.plan["scheduled_eval"] = {}
        self.assertIn('schedule a quality evaluation on sampled traffic', validate(self.plan))

    def test_sample_mismatch_is_reported(self):
        self.plan["samples"][0]["expect"] = ["throttles"]
        self.assertIn('sample s1 fired []', validate(self.plan))

    def test_below_comparison_fires(self):
        self.assertEqual(firing(self.plan, {"sampled_grounding": 0.5}), ["grounding-drop"])

    def test_unsupported_comparison_is_flagged(self):
        self.plan["alarms"][0]["comparison"] = "abvoe"
        self.assertIn(f'alarm {self.plan["alarms"][0]["name"]} needs an above or below comparison', validate(self.plan))


    def test_null_threshold_is_blocked_without_crashing(self):
        self.plan["alarms"][0]["threshold"] = None
        issues = validate(self.plan)
        self.assertIn("alarm throttles needs a metric and a numeric threshold", issues)
        self.assertTrue(any("add alarms for" in i for i in issues))

    def test_null_metric_is_blocked(self):
        self.plan["alarms"][0]["metric"] = None
        self.assertIn("alarm throttles needs a metric and a numeric threshold", validate(self.plan))

    def test_text_sample_value_is_blocked(self):
        case = self.plan["samples"][0]
        metric = next(iter(case["values"]))
        case["values"][metric] = "0"
        self.assertIn(f"sample {case['id']} has non-numeric values for ['{metric}']", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
