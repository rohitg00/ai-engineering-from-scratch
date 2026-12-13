"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/11-genai-solution-design/docs/en.md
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

    def test_constraint_without_decision_is_blocked(self):
        self.plan["decisions"].pop()
        self.assertIn('constraint budget has no decision with evidence', validate(self.plan))

    def test_untraced_decision_is_blocked(self):
        self.plan["decisions"].append({"constraint": "future", "choice": "vector store", "evidence": "none"})
        self.assertIn('decision future does not trace to a constraint', validate(self.plan))

    def test_confidential_data_needs_private_connectivity(self):
        self.plan["private_connectivity"] = False
        self.assertIn('confidential data requires private connectivity to Bedrock', validate(self.plan))

    def test_region_outside_allowlist_is_blocked(self):
        self.plan["deployment_regions"].append("us-east-1")
        self.assertIn('deployment regions must stay inside the residency allowlist', validate(self.plan))

    def test_poc_without_baseline_is_blocked(self):
        self.plan["proof_of_concept"]["baseline"] = ""
        self.assertIn('proof of concept needs a baseline, a threshold, and at least 30 fixed examples', validate(self.plan))

    def test_single_model_poc_is_blocked(self):
        self.plan["proof_of_concept"]["models"] = ["model-a"]
        self.assertIn('compare at least two candidate models in the proof of concept', validate(self.plan))

    def test_lens_review_must_cover_all_pillars(self):
        del self.plan["lens_review"]["sustainability"]
        self.assertIn('lens review must record all six pillars', validate(self.plan))

    def test_duplicate_models_are_flagged(self):
        self.plan["proof_of_concept"]["models"] = ["model-a", "model-a"]
        self.assertIn('compare at least two candidate models in the proof of concept', validate(self.plan))

    def test_empty_pillar_review_is_flagged(self):
        self.plan["lens_review"]["security"] = ""
        self.assertIn('lens review must record all six pillars', validate(self.plan))


    def test_infinite_threshold_is_blocked(self):
        self.plan["proof_of_concept"]["threshold"] = float("inf")
        self.assertIn("proof of concept needs a baseline, a threshold, and at least 30 fixed examples", validate(self.plan))

    def test_null_or_infinite_eval_set_is_blocked(self):
        message = "proof of concept needs a baseline, a threshold, and at least 30 fixed examples"
        for size in (None, float("inf")):
            self.plan["proof_of_concept"]["eval_set_size"] = size
            self.assertIn(message, validate(self.plan))

if __name__ == "__main__":
    unittest.main()
