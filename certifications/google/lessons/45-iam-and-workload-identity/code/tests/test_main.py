"""Tests for the offline plan validator.

Lesson: certifications/google/lessons/45-iam-and-workload-identity/docs/en.md
"""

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

    def test_deployment_caller_and_runtime_identities_must_be_distinct(self):
        self.plan.update({"caller":"mcp-runtime"})
        self.assertIn("deployment, caller and runtime identities must be distinct", validate(self.plan))

    def test_keys_must_be_short_lived(self):
        self.plan.update({"long_lived_keys":True})
        self.assertIn("keys must be short-lived", validate(self.plan))

    def test_public_or_basic_role_grant(self):
        self.plan.update({"bindings":[{"principal":"allUsers","role":"roles/run.invoker","resource":"service/policy-retrieval"}]})
        self.assertIn("public or basic role grant", validate(self.plan))

    def test_inherited_basic_role(self):
        self.plan.update({"inherited_roles":["roles/editor"]})
        self.assertIn("inherited basic role", validate(self.plan))

    def test_required_least_privilege_grants_are_missing_or_extra(self):
        self.plan.update({"bindings":[]})
        self.assertIn("required least-privilege grants are missing or extra", validate(self.plan))

    def test_correct_role_on_unrelated_service_does_not_satisfy_plan(self):
        invocation = next(binding for binding in self.plan["bindings"] if binding["role"] == "roles/run.invoker")
        invocation["resource"] = "service/other"
        self.assertIn("required least-privilege grants are missing or extra", validate(self.plan))


if __name__ == "__main__":
    unittest.main()
