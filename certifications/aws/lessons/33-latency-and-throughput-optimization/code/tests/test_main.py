"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/33-latency-and-throughput-optimization/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, finish_times


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_sequential_guardrail_breaks_ttft(self):
        self.plan["stages"][1]["after"] = ["input-guardrail"]
        self.assertIn('TTFT 1550 ms exceeds 1500 ms', validate(self.plan))

    def test_long_output_breaks_total(self):
        self.plan["model"]["max_output_tokens"] = 1500
        self.assertIn('total 16300 ms exceeds 6000 ms', validate(self.plan))

    def test_big_prompt_breaks_ttft(self):
        self.plan["model"]["input_tokens"] = 6000
        self.assertIn('TTFT 1750 ms exceeds 1500 ms', validate(self.plan))

    def test_streaming_required(self):
        self.plan["streaming"] = False
        self.assertIn('stream interactive responses', validate(self.plan))

    def test_average_budget_is_flagged(self):
        self.plan["percentile"] = "mean"
        self.assertIn('set the budget on p95 or p99, not the average', validate(self.plan))

    def test_bad_dependency_is_flagged(self):
        self.plan["stages"][2]["after"] = ["rerank"]
        self.assertIn('stage retrieve depends on a later or unknown stage', validate(self.plan))

    def test_parallel_stages_take_max(self):
        first, complete = finish_times(self.plan)
        self.assertEqual(complete["rerank"], 850)
        self.assertEqual(first["generate"], 850 + 450)

    def test_output_guardrail_adds_to_total(self):
        self.plan["stages"].append({"name": "output-guardrail", "ms": 1000, "after": ["generate"]})
        self.assertIn('total 6300 ms exceeds 6000 ms', validate(self.plan))

    def test_bad_dependency_skips_timings(self):
        self.plan["stages"][2]["after"] = ["rerank"]
        self.assertEqual(validate(self.plan), ['stage retrieve depends on a later or unknown stage'])


    def test_duplicate_stage_names_are_blocked(self):
        self.plan["stages"].append(dict(self.plan["stages"][0]))
        self.assertEqual(validate(self.plan), ["stage names must be unique"])

    def test_first_token_stage_must_generate(self):
        self.plan["first_token_stage"] = "rewrite"
        self.assertEqual(validate(self.plan), ["first_token_stage must name a generate stage"])

    def test_zero_generation_speed_is_blocked(self):
        self.plan["model"]["output_tokens_per_second"] = 0
        self.assertEqual(validate(self.plan), ["model timings must be finite numbers with a positive output_tokens_per_second"])

if __name__ == "__main__":
    unittest.main()
