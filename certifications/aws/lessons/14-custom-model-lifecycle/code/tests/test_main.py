"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/14-custom-model-lifecycle/docs/en.md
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

    def test_customization_needs_justification(self):
        self.plan["justification"]["retrieval_result"] = ""
        self.assertIn('show prompting and retrieval results before customizing', validate(self.plan))

    def test_fresh_facts_goal_is_blocked(self):
        self.plan["justification"]["goal"] = "fresh-facts"
        self.assertIn('use retrieval, not fine-tuning, for facts that change', validate(self.plan))

    def test_missing_lineage_is_blocked(self):
        self.plan["versions"][1]["adapter_sha256"] = ""
        self.assertIn("version 3 is missing lineage ['adapter_sha256']", validate(self.plan))

    def test_unreviewed_dataset_is_blocked(self):
        self.plan["versions"][1]["dataset_pii_reviewed"] = False
        self.assertIn('version 3 training data has no PII review', validate(self.plan))

    def test_regression_is_blocked(self):
        self.plan["versions"][1]["eval_score"] = 0.8
        self.assertIn('candidate regresses against the production baseline', validate(self.plan))

    def test_all_at_once_rollout_is_blocked(self):
        self.plan["rollout"]["strategy"] = "all-at-once"
        self.assertIn('roll out gradually with alarms', validate(self.plan))

    def test_rollback_version_must_exist(self):
        self.plan["previous_version"] = "1"
        self.assertIn('keep the previous version registered for rollback', validate(self.plan))

    def test_retired_base_model_is_blocked(self):
        self.plan["base_model_retirement"] = "2026-11-01"
        self.assertIn('base model is already retired', validate(self.plan))

    def test_baseline_must_match_production_version(self):
        self.plan["versions"][0]["eval_score"] = 0.95
        self.assertIn("gate baseline must equal the production version's score", validate(self.plan))

    def test_missing_as_of_is_flagged(self):
        del self.plan["as_of"]
        self.assertIn('record the as_of date for the retirement check', validate(self.plan))


    def test_unregistered_candidate_is_blocked(self):
        self.plan["candidate"] = "v99"
        self.assertIn("candidate v99 is not a registered version", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
