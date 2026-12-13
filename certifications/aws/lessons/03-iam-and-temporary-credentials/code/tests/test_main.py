# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/03-iam-and-temporary-credentials/docs/en.md
# Reference: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import decision


class LessonTests(unittest.TestCase):
    allow = {("read", "report")}

    def test_matching_allow(self):
        self.assertEqual(decision("read", "report", 20, 60, self.allow, set()), "allowed")

    def test_action_not_granted(self):
        self.assertEqual(decision("write", "report", 20, 60, self.allow, set()), "implicit deny")

    def test_resource_not_granted(self):
        self.assertEqual(decision("read", "other", 20, 60, self.allow, set()), "implicit deny")

    def test_conflicting_deny(self):
        self.assertEqual(decision("read", "report", 20, 60, self.allow, self.allow), "explicit deny")

    def test_expiry_boundary(self):
        self.assertEqual(decision("read", "report", 60, 60, self.allow, set()), "expired session")


if __name__ == "__main__":
    unittest.main()
