"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/29-data-security-and-privacy/docs/en.md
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

    def test_aws_owned_key_on_sensitive_is_flagged(self):
        self.plan["stores"][1]["kms_key"] = "aws-owned"
        self.assertIn('vector-index needs a customer managed KMS key', validate(self.plan))

    def test_broad_log_readers_are_flagged(self):
        self.plan["stores"][3]["readers"] = ["*"]
        self.assertIn('invocation-logs readers must be narrow', validate(self.plan))

    def test_pii_handling_required(self):
        self.plan["stores"][2]["pii_handling"] = "none"
        self.assertIn('agent-memory needs PII handling', validate(self.plan))

    def test_retention_required(self):
        self.plan["stores"][3]["retention_days"] = 0
        self.assertIn('invocation-logs needs a retention period', validate(self.plan))

    def test_region_enforced(self):
        self.plan["stores"][2]["region"] = "us-east-1"
        self.assertIn('agent-memory is outside approved Regions', validate(self.plan))

    def test_index_inherits_classification(self):
        self.plan["stores"][1]["classification"] = "internal"
        self.assertIn('vector-index must inherit the classification of source-bucket', validate(self.plan))

    def test_macie_required(self):
        self.plan["macie_scans_sources"] = False
        self.assertIn('scan source buckets with Macie', validate(self.plan))

    def test_unknown_parent_is_flagged(self):
        store = next(s for s in self.plan["stores"] if s.get("derived_from"))
        store["derived_from"] = "source-bukcet"
        self.assertIn(f'{store["name"]} derives from unknown store source-bukcet', validate(self.plan))


    def test_store_derived_from_pii_inherits_handling(self):
        self.plan["stores"].append({"name": "log-index", "classification": "confidential", "derived_from": "invocation-logs", "kms_key": "customer-managed", "readers": ["audit-role"], "retention_days": 90, "region": self.plan["stores"][0]["region"]})
        self.assertIn("log-index needs PII handling", validate(self.plan))

    def test_pii_survives_two_derivations(self):
        region = self.plan["stores"][0]["region"]
        base = {"classification": "confidential", "kms_key": "customer-managed", "readers": ["audit-role"], "retention_days": 90, "region": region}
        self.plan["stores"].append(dict(base, name="log-index", derived_from="invocation-logs", pii_handling="restricted"))
        self.plan["stores"].append(dict(base, name="eval-copy", derived_from="log-index"))
        self.assertIn("eval-copy needs PII handling", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
