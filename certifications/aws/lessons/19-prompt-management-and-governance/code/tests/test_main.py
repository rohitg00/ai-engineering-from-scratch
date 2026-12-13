"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/19-prompt-management-and-governance/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, variables


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_missing_output_format_is_flagged(self):
        self.plan["templates"][0]["output_format"] = ""
        self.assertIn('claims-summary needs role, task, and output_format sections', validate(self.plan))

    def test_undeclared_variable_is_flagged(self):
        self.plan["templates"][0]["task"] += " Use {{tone}}."
        self.assertIn('claims-summary declared variables do not match the template', validate(self.plan))

    def test_guardrail_link_required(self):
        self.plan["templates"][0]["guardrail_id"] = ""
        self.assertIn('claims-summary must link a guardrail', validate(self.plan))

    def test_draft_in_production_is_blocked(self):
        self.plan["templates"][0]["production_version"] = "DRAFT"
        self.assertIn('claims-summary production must pin a numbered version', validate(self.plan))

    def test_unapproved_version_is_blocked(self):
        self.plan["templates"][0]["versions"][1]["approved_by"] = ""
        self.assertIn('claims-summary version 3 lacks approval or a passing regression run', validate(self.plan))

    def test_regression_cases_required(self):
        self.plan["templates"][0]["regression_cases"] = []
        self.assertIn('claims-summary needs at least 3 regression cases', validate(self.plan))

    def test_prompt_version_must_be_logged(self):
        self.plan["audit"]["log_fields"].remove("prompt_version")
        self.assertIn('enable CloudTrail and log the prompt version per request', validate(self.plan))

    def test_variables_are_parsed(self):
        self.assertEqual(variables("Hi {{ name }} from {{team}}"), {"name", "team"})

    def test_uppercase_variable_is_detected(self):
        self.plan["templates"][0]["task"] += " {{Tone}}"
        self.assertIn(f'{self.plan["templates"][0]["id"]} declared variables do not match the template', validate(self.plan))


if __name__ == "__main__":
    unittest.main()
