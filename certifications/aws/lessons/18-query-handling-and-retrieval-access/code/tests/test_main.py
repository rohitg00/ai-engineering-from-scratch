"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/18-query-handling-and-retrieval-access/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, decompose, check_arguments


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_vague_description_is_flagged(self):
        self.plan["tool"]["description"] = "search"
        self.assertIn('tool needs a name and a description the model can act on', validate(self.plan))

    def test_unbounded_query_is_flagged(self):
        del self.plan["tool"]["inputSchema"]["json"]["properties"]["query"]["maxLength"]
        self.assertIn('query must be required and length-bounded', validate(self.plan))

    def test_unbounded_results_are_flagged(self):
        self.plan["tool"]["inputSchema"]["json"]["properties"]["max_results"]["maximum"] = 500
        self.assertIn('max_results must be bounded at 10 or fewer', validate(self.plan))

    def test_model_supplied_tenant_is_flagged(self):
        self.plan["tool"]["inputSchema"]["json"]["properties"]["tenant"] = {"type": "string"}
        self.assertIn('access scope must come from caller identity, not tool arguments', validate(self.plan))

    def test_open_schema_is_flagged(self):
        self.plan["tool"]["inputSchema"]["json"]["additionalProperties"] = True
        self.assertIn('reject unknown tool arguments', validate(self.plan))

    def test_decomposition_mismatch_is_reported(self):
        self.plan["cases"][1]["expected"] = ["file", "claim"]
        self.assertIn('case c2 decomposes differently than expected', validate(self.plan))

    def test_server_rejects_out_of_range_arguments(self):
        schema = self.plan["tool"]["inputSchema"]["json"]
        self.assertEqual(check_arguments(schema, {"query": "x", "max_results": 50}), ["max_results out of range"])
        self.assertEqual(check_arguments(schema, {"query": "x", "tenant": "a"}), ["unknown tenant"])

    def test_query_must_be_a_string(self):
        self.plan["tool"]["inputSchema"]["json"]["properties"]["query"]["type"] = "number"
        self.assertIn('query must be required and length-bounded', validate(self.plan))

    def test_argument_types_and_lengths_are_enforced(self):
        schema = self.plan["tool"]["inputSchema"]["json"]
        self.assertIn('query must be a string', check_arguments(schema, {"query": 7}))
        self.assertIn('max_results must be a integer', check_arguments(schema, {"query": "x", "max_results": "2"}))


    def test_text_max_results_is_blocked(self):
        def find(node):
            if isinstance(node, dict):
                if "max_results" in node:
                    return node
                return next((f for f in map(find, node.values()) if f is not None), None)
            if isinstance(node, list):
                return next((f for f in map(find, node) if f is not None), None)
            return None
        find(self.plan)["max_results"]["type"] = "string"
        self.assertIn("max_results must be an integer", validate(self.plan))

    def test_impossible_result_bounds_are_blocked(self):
        def find(node):
            if isinstance(node, dict):
                if "max_results" in node:
                    return node
                return next((f for f in map(find, node.values()) if f is not None), None)
            if isinstance(node, list):
                return next((f for f in map(find, node) if f is not None), None)
            return None
        find(self.plan)["max_results"]["maximum"] = -1
        self.assertIn("max_results bounds must satisfy 1 <= minimum <= maximum", validate(self.plan))

    def test_float_result_bounds_are_accepted(self):
        def find(node):
            if isinstance(node, dict):
                if "max_results" in node:
                    return node
                return next((f for f in map(find, node.values()) if f is not None), None)
            if isinstance(node, list):
                return next((f for f in map(find, node) if f is not None), None)
            return None
        find(self.plan)["max_results"].update(minimum=1.0, maximum=8.0)
        self.assertEqual(validate(self.plan), [])

if __name__ == "__main__":
    unittest.main()
