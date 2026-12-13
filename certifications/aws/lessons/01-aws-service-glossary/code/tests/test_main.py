# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/01-aws-service-glossary/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import service_fit


class LessonTests(unittest.TestCase):

    def test_object_storage(self):
        self.assertEqual(service_fit(["object storage"]), {"object storage": "Amazon S3"})

    def test_monitoring_vs_audit(self):
        result = service_fit(["operational metrics", "audit API activity"])
        self.assertEqual(list(result.values()), ["Amazon CloudWatch", "AWS CloudTrail"])

    def test_compute(self):
        result = service_fit(["event-driven short compute", "run container tasks"])
        self.assertEqual(list(result.values()), ["AWS Lambda", "Amazon ECS"])

    def test_managed_model(self):
        self.assertEqual(service_fit(["managed model inference"])["managed model inference"], "Amazon Bedrock")

    def test_unknown_requirement(self):
        self.assertEqual(service_fit(["something"])["something"], "research required")


if __name__ == "__main__":
    unittest.main()
