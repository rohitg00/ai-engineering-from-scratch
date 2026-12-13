"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/30-ai-governance-and-responsible-ai/docs/en.md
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

    def test_owner_required(self):
        self.plan["documentation"]["owner"] = ""
        self.assertIn('documentation needs owner', validate(self.plan))

    def test_lineage_required(self):
        del self.plan["lineage"]["guardrail_version"]
        self.assertIn("lineage must record ['data_sources', 'guardrail_version', 'model_id', 'prompt_version']", validate(self.plan))

    def test_overall_threshold(self):
        self.plan["evaluation"]["overall"] = 0.8
        self.assertIn('overall evaluation is below threshold', validate(self.plan))

    def test_fairness_gap_is_flagged(self):
        self.plan["evaluation"]["slices"]["non-native-english"] = 0.7
        self.assertIn('fairness slice non-native-english is below the allowed gap', validate(self.plan))

    def test_disclosure_required(self):
        self.plan["transparency"]["ai_disclosure"] = False
        self.assertIn('disclose AI use and show citations', validate(self.plan))

    def test_appeal_required(self):
        self.plan["transparency"]["appeal_path"] = ""
        self.assertIn('give users a way to correct or appeal', validate(self.plan))

    def test_audit_required(self):
        self.plan["audit"]["config_rules"] = []
        self.assertIn('enable CloudTrail and Config rules', validate(self.plan))

    def test_approval_required(self):
        self.plan["approval"]["rollback_plan"] = ""
        self.assertIn('record the approver and rollback plan', validate(self.plan))

    def test_empty_lineage_is_flagged(self):
        self.plan["lineage"]["model_id"] = ""
        self.assertTrue(any(i.startswith("lineage must record") for i in validate(self.plan)))


    def test_blank_data_source_is_blocked(self):
        self.plan["lineage"]["data_sources"] = ["  "]
        self.assertIn("lineage data_sources must list nonblank source identifiers", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
