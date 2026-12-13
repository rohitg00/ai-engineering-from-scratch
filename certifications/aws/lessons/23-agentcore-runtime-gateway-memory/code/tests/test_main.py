"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/23-agentcore-runtime-gateway-memory/docs/en.md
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

    def test_shared_session_id_is_flagged(self):
        self.plan["runtime"]["session_id_scope"] = "global"
        self.assertIn('use one runtimeSessionId per user conversation', validate(self.plan))

    def test_lifetime_over_limit_is_flagged(self):
        self.plan["runtime"]["max_lifetime_seconds"] = 43200
        self.assertIn('idle timeout and max lifetime must fit the 8-hour microVM limit', validate(self.plan))

    def test_ephemeral_state_is_flagged(self):
        self.plan["runtime"]["state_store"] = "local-disk"
        self.assertIn('persist state outside the ephemeral session', validate(self.plan))

    def test_open_gateway_is_flagged(self):
        self.plan["gateway"]["inbound_auth"] = "none"
        self.assertIn('production gateways need OAuth or IAM inbound authorization', validate(self.plan))

    def test_lambda_target_role_is_enforced(self):
        self.plan["gateway"]["targets"][0]["outbound"] = "api-key"
        self.assertIn('lambda target claim-status must use the gateway service role', validate(self.plan))

    def test_openapi_target_needs_credentials(self):
        self.plan["gateway"]["targets"][1]["outbound"] = "none"
        self.assertIn('target policy-api needs outbound credentials', validate(self.plan))

    def test_namespace_without_actor_is_flagged(self):
        self.plan["memory"]["strategies"][1]["namespace"] = "/preferences/"
        self.assertIn('namespace for USER_PREFERENCE must include {actorId}', validate(self.plan))

    def test_memory_expiry_required(self):
        self.plan["memory"]["event_expiry_days"] = 0
        self.assertIn('set a memory event expiry that matches retention policy', validate(self.plan))

    def test_tracing_required(self):
        self.plan["observability"]["tracing"] = False
        self.assertIn('enable AgentCore Observability tracing', validate(self.plan))

    def test_missing_outbound_is_flagged(self):
        del self.plan["gateway"]["targets"][1]["outbound"]
        self.assertIn('target policy-api needs outbound credentials', validate(self.plan))

    def test_negative_expiry_is_flagged(self):
        self.plan["memory"]["event_expiry_days"] = -1
        self.assertIn('set a memory event expiry that matches retention policy', validate(self.plan))

    def test_smithy_and_api_gateway_targets_are_supported(self):
        self.plan["gateway"]["targets"] += [
            {"name": "orders", "type": "smithy", "outbound": "gateway-iam-role"},
            {"name": "quotes", "type": "api-gateway", "outbound": "api-key"},
        ]
        self.assertEqual(validate(self.plan), [])

    def test_unsupported_outbound_combination_is_flagged(self):
        self.plan["gateway"]["targets"].append({"name": "quotes", "type": "api-gateway", "outbound": "oauth-client-credentials"})
        self.assertIn("api-gateway target quotes does not support oauth-client-credentials outbound auth", validate(self.plan))


    def test_null_timeout_is_blocked(self):
        self.plan["runtime"]["idle_timeout_seconds"] = None
        self.assertIn("idle timeout and max lifetime must fit the 8-hour microVM limit", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
