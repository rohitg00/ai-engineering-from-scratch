"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/13-cross-region-resilience/docs/en.md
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

    def test_residency_without_matching_profile_is_blocked(self):
        self.plan["residency"] = "de-only"
        self.assertIn('inference profile scope violates the residency rule', validate(self.plan))

    def test_single_region_model_id_is_flagged(self):
        self.plan["inference_profile"] = "example-text-model-v1"
        self.assertIn('use a cross-Region inference profile ID with a geography prefix', validate(self.plan))

    def test_global_profile_violates_eu_residency(self):
        self.plan["inference_profile"] = "global.example-text-model-v1"
        self.assertIn('inference profile scope violates the residency rule', validate(self.plan))

    def test_us_profile_violates_eu_residency(self):
        self.plan["inference_profile"] = "us.example-text-model-v1"
        self.assertIn('inference profile scope violates the residency rule', validate(self.plan))

    def test_breaker_needs_sane_threshold(self):
        self.plan["breaker"]["failure_threshold"] = 50
        self.assertIn('breaker needs a threshold of 2-10 failures and a cool-down', validate(self.plan))

    def test_tight_retry_loop_is_blocked(self):
        self.plan["retry"]["jitter"] = False
        self.assertIn('retries need exponential backoff with jitter and at most 5 attempts', validate(self.plan))

    def test_same_path_fallback_is_blocked(self):
        self.plan["fallback_chain"] = ["eu.example-text-model-v1"]
        self.assertIn('fallback chain must start with a different model path', validate(self.plan))

    def test_degraded_response_required(self):
        self.plan["degraded_response"] = ""
        self.assertIn('define an honest degraded response for when every path is open', validate(self.plan))

    def test_breaker_opens_then_recovers(self):
        self.assertEqual(replay(self.plan), ["primary", "fallback", "fallback", "fallback", "fallback", "fallback", "fallback", "primary"])

    def test_global_profile_allowed_without_residency(self):
        self.plan["residency"] = "none"
        self.plan["inference_profile"] = "global.example-text-model-v1"
        self.assertEqual(validate(self.plan), [])

    def test_global_fallback_violates_residency(self):
        self.plan["fallback_chain"] = ["global.example-small-model-v1"]
        self.assertIn('fallback global.example-small-model-v1 violates the residency rule', validate(self.plan))


    def test_missing_outcomes_and_negative_retries_are_blocked(self):
        del self.plan["outcomes"]
        self.plan["retry"]["max_attempts"] = -1
        issues = validate(self.plan)
        self.assertIn("provide an outcomes list to replay", issues)
        self.assertIn("retries need exponential backoff with jitter and at most 5 attempts", issues)

if __name__ == "__main__":
    unittest.main()
