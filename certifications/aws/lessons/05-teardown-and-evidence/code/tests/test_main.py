# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/05-teardown-and-evidence/docs/en.md
# Reference: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/what-is-billing.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import closeout


class LessonTests(unittest.TestCase):

    def test_all_verified(self):
        self.assertEqual(closeout({"job"}, {"job": "verified absent"}), {})

    def test_missing(self):
        self.assertEqual(closeout({"job"}, {}), {"job": "missing evidence"})

    def test_delete_request_not_evidence(self):
        self.assertEqual(closeout({"job"}, {"job": "deletion requested"}), {"job": "deletion requested"})

    def test_retained_is_open(self):
        self.assertEqual(closeout({"logs"}, {"logs": "retained by policy"}), {"logs": "retained by policy"})

    def test_outside_scope_not_returned(self):
        self.assertEqual(closeout({"job"}, {"other": "present"}), {"job": "missing evidence"})


if __name__ == "__main__":
    unittest.main()
