"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/35-genai-evaluation-systems/docs/en.md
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

    def test_safety_cases_required(self):
        self.plan["dataset"]["counts"]["safety"] = 0
        self.assertIn('dataset needs at least 10 safety cases', validate(self.plan))

    def test_holdout_required(self):
        self.plan["dataset"]["holdout_fraction"] = 0
        self.assertIn('version the dataset and keep a holdout', validate(self.plan))

    def test_uncalibrated_judge_is_flagged(self):
        self.plan["judge"]["human_agreement"] = 0.6
        self.assertIn('calibrate the judge to at least 0.8 agreement with human labels', validate(self.plan))

    def test_same_family_judge_is_flagged(self):
        self.plan["judge"]["family"] = "family-a"
        self.assertIn('use a judge from a different model family when possible', validate(self.plan))

    def test_threshold_failure_is_flagged(self):
        self.plan["candidate"]["scores"]["faithfulness"] = 0.85
        self.assertIn('faithfulness 0.85 is below threshold 0.90', validate(self.plan))

    def test_regression_is_flagged(self):
        self.plan["candidate"]["scores"]["correctness"] = 0.86
        self.plan["baseline"]["correctness"] = 0.9
        self.assertIn('correctness regresses against baseline', validate(self.plan))

    def test_baseline_regression_without_threshold(self):
        del self.plan["thresholds"]["faithfulness"]
        self.plan["candidate"]["scores"]["faithfulness"] = 0.5
        self.assertIn('faithfulness regresses against baseline', validate(self.plan))

    def test_holdout_bounds(self):
        self.plan["dataset"]["holdout_fraction"] = 1
        self.assertIn('version the dataset and keep a holdout', validate(self.plan))


    def test_no_gated_metric_is_blocked(self):
        self.plan["thresholds"] = {}
        self.assertIn("gate at least one metric with a threshold and a candidate score", validate(self.plan))

    def test_nan_score_is_blocked(self):
        self.plan["candidate"]["scores"]["correctness"] = float("nan")
        self.assertIn("thresholds, baseline, tolerance, and scores must be finite numbers", validate(self.plan))

    def test_drop_equal_to_tolerance_is_allowed(self):
        self.plan["candidate"]["scores"]["correctness"] = 0.85
        self.assertEqual(validate(self.plan), [])

    def test_text_count_and_infinite_agreement_are_blocked(self):
        self.plan["dataset"]["counts"]["safety"] = "30"
        self.plan["judge"]["human_agreement"] = float("inf")
        issues = validate(self.plan)
        self.assertIn("dataset needs at least 10 safety cases", issues)
        self.assertIn("calibrate the judge to at least 0.8 agreement with human labels", issues)

if __name__ == "__main__":
    unittest.main()
