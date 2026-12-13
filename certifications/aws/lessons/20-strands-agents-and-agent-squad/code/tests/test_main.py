"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/20-strands-agents-and-agent-squad/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, classify


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_duplicate_descriptions_are_flagged(self):
        self.plan["agents"][1]["description"] = self.plan["agents"][0]["description"]
        self.assertIn('each agent needs a distinct, specific description', validate(self.plan))

    def test_default_or_message_required(self):
        self.plan["default_agent"] = ""
        self.assertIn('configure a default agent or a no-selection message', validate(self.plan))

    def test_in_memory_storage_is_flagged(self):
        self.plan["storage"] = "in-memory"
        self.assertIn('use durable chat storage in production', validate(self.plan))

    def test_unbounded_history_is_flagged(self):
        self.plan["max_message_pairs_per_agent"] = 0
        self.assertIn('bound message pairs per agent', validate(self.plan))

    def test_tool_docstring_required(self):
        self.plan["agents"][0]["tools"][0]["docstring"] = "invoice"
        self.assertIn('tool get_invoice needs a docstring the model can read', validate(self.plan))

    def test_multi_agent_needs_justification(self):
        self.plan["why_multi_agent"] = ""
        self.assertIn('justify why one agent with tools is not enough', validate(self.plan))

    def test_misrouted_case_is_reported(self):
        self.plan["routing_cases"][0]["expected"] = "claims"
        self.assertIn('routing case r1 went to billing', validate(self.plan))

    def test_tie_falls_back_to_default(self):
        self.assertEqual(classify(self.plan, "invoice for my claim"), "general")


if __name__ == "__main__":
    unittest.main()
