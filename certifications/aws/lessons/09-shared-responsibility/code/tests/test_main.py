# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/09-shared-responsibility/docs/en.md
# Reference: https://aws.amazon.com/compliance/shared-responsibility-model/
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import control_owner


class LessonTests(unittest.TestCase):

    def test_infrastructure(self):
        self.assertEqual(control_owner("EC2", "physical infrastructure"), "AWS")

    def test_data_classification(self):
        self.assertEqual(control_owner("Lambda", "data classification"), "customer")

    def test_ec2_guest_patches(self):
        self.assertEqual(control_owner("EC2", "guest operating system patches"), "customer")

    def test_lambda_guest_patches(self):
        self.assertEqual(control_owner("Lambda", "guest operating system patches"), "not exposed to customer")

    def test_unmodeled_service(self):
        self.assertEqual(control_owner("other", "guest operating system patches"), "review service scope")


if __name__ == "__main__":
    unittest.main()
