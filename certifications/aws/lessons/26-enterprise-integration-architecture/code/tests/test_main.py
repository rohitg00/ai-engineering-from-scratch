"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/26-enterprise-integration-architecture/docs/en.md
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

    def test_unauthenticated_api_is_flagged(self):
        self.plan["apis"][0]["auth"] = "none"
        self.assertIn('api summarize must authenticate callers', validate(self.plan))

    def test_unthrottled_api_is_flagged(self):
        self.plan["apis"][0]["throttle_rps"] = 0
        self.assertIn('api summarize needs throttling', validate(self.plan))

    def test_point_to_point_fanout_is_flagged(self):
        self.plan["events"][0]["transport"] = "direct"
        self.assertIn('event claim-submitted fans out; use EventBridge', validate(self.plan))

    def test_missing_endpoint_is_flagged(self):
        self.plan["network"]["vpc_endpoints"].remove("bedrock-runtime")
        self.assertIn("add VPC endpoints for ['bedrock-runtime']", validate(self.plan))

    def test_internet_gateway_is_flagged(self):
        self.plan["network"]["internet_gateway"] = True
        self.assertIn('workload subnets must not route to an internet gateway', validate(self.plan))

    def test_evaluation_gate_required(self):
        self.plan["pipeline"].remove("evaluate")
        self.assertIn('pipeline must run build, test deploy, evaluate, approve, then production', validate(self.plan))

    def test_production_before_evaluation_is_flagged(self):
        self.plan["pipeline"] = ["build", "deploy-test", "deploy-prod", "evaluate", "approve"]
        self.assertIn('pipeline must run build, test deploy, evaluate, approve, then production', validate(self.plan))

    def test_long_lived_keys_are_flagged(self):
        self.plan["client_credentials"] = "long-lived"
        self.assertIn('clients must not hold long-lived AWS credentials', validate(self.plan))

    def test_negative_throttle_is_flagged(self):
        self.plan["apis"][0]["throttle_rps"] = -1
        self.assertIn(f'api {self.plan["apis"][0]["name"]} needs throttling', validate(self.plan))


    def test_infinite_throttle_is_blocked(self):
        self.plan["apis"][0]["throttle_rps"] = float("inf")
        self.assertTrue(any("needs throttling" in i for i in validate(self.plan)))

if __name__ == "__main__":
    unittest.main()
