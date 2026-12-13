"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/22-mcp-servers-on-lambda-and-ecs/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, placement


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_long_tool_on_lambda_is_flagged(self):
        self.plan["tools"][2]["host"] = "lambda"
        self.assertIn('tool bulk_reconcile belongs on ecs', validate(self.plan))

    def test_simple_tool_on_ecs_is_allowed(self):
        self.plan["tools"][1]["host"] = "ecs"
        self.assertEqual(validate(self.plan), [])

    def test_schema_required(self):
        self.plan["tools"][0]["input_schema"] = {}
        self.assertIn('tool claim_status needs an input schema', validate(self.plan))

    def test_unbounded_results_are_flagged(self):
        self.plan["tools"][0]["max_result_kb"] = 0
        self.assertIn('tool claim_status must bound its result size', validate(self.plan))

    def test_unauthenticated_server_is_flagged(self):
        self.plan["server"]["auth"] = "none"
        self.assertIn('remote MCP servers must authenticate clients', validate(self.plan))

    def test_argument_based_authorization_is_flagged(self):
        self.plan["server"]["authorize_from"] = "arguments"
        self.assertIn('authorize tool calls from the caller identity', validate(self.plan))

    def test_exceptions_for_tool_errors_are_flagged(self):
        self.plan["server"]["tool_errors"] = "exception"
        self.assertIn('return tool failures as isError results', validate(self.plan))

    def test_stateful_short_tool_goes_to_ecs(self):
        self.assertEqual(placement({"max_runtime_seconds": 5, "stateful": True}), "ecs")

    def test_negative_result_bound_is_flagged(self):
        self.plan["tools"][0]["max_result_kb"] = -1
        self.assertIn('tool claim_status must bound its result size', validate(self.plan))


    def test_lambda_allows_thirty_minute_tools(self):
        self.assertEqual(placement({"max_runtime_seconds": 1500}), "lambda")
        self.assertEqual(placement({"max_runtime_seconds": 1801}), "ecs")

    def test_missing_runtime_is_blocked(self):
        del self.plan["tools"][0]["max_runtime_seconds"]
        self.assertTrue(any("positive max_runtime_seconds" in i for i in validate(self.plan)))

    def test_null_memory_is_blocked(self):
        self.plan["tools"][0]["memory_mb"] = None
        self.assertTrue(any("max_runtime_seconds and memory_mb" in i for i in validate(self.plan)))

if __name__ == "__main__":
    unittest.main()
