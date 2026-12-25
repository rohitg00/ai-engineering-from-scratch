import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import compliance_summary, deploy_decision, stale_evidence, template_violations

TAGS = {"owner": "o", "environment": "e", "data-classification": "c"}


class LessonTests(unittest.TestCase):

    def test_clean_bucket(self):
        resources = {"B": {"type": "bucket", "properties": {"block_public_access": True, "encryption": "kms", "tags": TAGS}}}
        self.assertEqual(template_violations(resources), [])

    def test_open_ssh(self):
        resources = {"S": {"type": "security_group", "properties": {"ingress": ["0.0.0.0/0:22"], "tags": TAGS}}}
        self.assertEqual(template_violations(resources), ["S: SSH open to the internet"])

    def test_missing_tags_listed(self):
        resources = {"S": {"type": "security_group", "properties": {"tags": {"owner": "o"}}}}
        self.assertEqual(template_violations(resources), ["S: missing tags environment, data-classification"])

    def test_exception_allows_deploy(self):
        self.assertEqual(deploy_decision(["a"], {"a"}), ("deploy", []))
        self.assertEqual(deploy_decision(["a", "b"], {"a"}), ("blocked", ["b"]))

    def test_summary(self):
        summary = compliance_summary([("r", "COMPLIANT"), ("r", "NON_COMPLIANT"), ("r", "NON_COMPLIANT")])
        self.assertEqual(summary["r"], {"COMPLIANT": 1, "NON_COMPLIANT": 2})

    def test_stale_evidence(self):
        evidence = [{"control": "c1", "collected_day": 0}, {"control": "c2", "collected_day": 80}]
        self.assertEqual(stale_evidence(evidence, 100, 30), ["c1"])


if __name__ == "__main__":
    unittest.main()
