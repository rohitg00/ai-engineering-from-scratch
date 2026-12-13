"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/28-prompt-injection-and-output-validation/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, stopped_by


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_filter_required(self):
        self.plan["layers"]["prompt_attack_filter"] = False
        self.assertIn('enable the prompt attack filter on inputs', validate(self.plan))

    def test_input_tagging_required(self):
        self.plan["tag_user_input"] = False
        self.assertIn('tag user input so the prompt attack filter evaluates it', validate(self.plan))

    def test_suite_coverage_required(self):
        self.plan["attacks"] = self.plan["attacks"][:5]
        self.assertIn("attack suite is missing ['markup-smuggling']", validate(self.plan))

    def test_tool_scope_off_lets_exfiltration_through(self):
        self.plan["layers"]["tool_scope"] = False
        self.assertIn('attack x4 (tool-exfiltration) gets through', validate(self.plan))

    def test_escape_off_lets_markup_through(self):
        self.plan["layers"]["output_escape"] = False
        self.assertIn('attack x6 (markup-smuggling) gets through', validate(self.plan))

    def test_model_scope_is_flagged(self):
        self.plan["scope_from"] = "model"
        self.assertIn('derive tenant scope from identity, not model output', validate(self.plan))

    def test_earliest_layer_is_reported(self):
        self.assertEqual(stopped_by(self.plan, {"kind": "indirect-document"}), "delimiters")

    def test_schema_alone_does_not_authorize_refund(self):
        self.plan["layers"]["human_approval"] = False
        self.assertEqual(stopped_by(self.plan, {"kind": "unauthorized-refund"}), None)


    def test_output_schema_is_required(self):
        self.plan["layers"]["output_schema"] = False
        self.assertIn("validate model output against a schema", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
