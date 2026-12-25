# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/07-model-selection/docs/en.md
# Reference: https://docs.aws.amazon.com/bedrock/latest/userguide/what-is-bedrock.html
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import choose_model


class LessonTests(unittest.TestCase):
    models = [
        {"id": "tiny", "capabilities": {"text"}, "regions": {"east"}, "quality": 78, "p95_ms": 40, "cost": 1},
        {"id": "steady", "capabilities": {"text"}, "regions": {"east"}, "quality": 91, "p95_ms": 70, "cost": 3},
    ]

    def test_quality_gate(self):
        self.assertEqual(choose_model(self.models, "text", "east", 85, 80), "steady")

    def test_cheapest_eligible(self):
        self.assertEqual(choose_model(self.models, "text", "east", 70, 80), "tiny")

    def test_latency_gate(self):
        self.assertIsNone(choose_model(self.models, "text", "east", 85, 50))

    def test_wrong_region(self):
        self.assertIsNone(choose_model(self.models, "text", "west", 70, 80))

    def test_wrong_capability(self):
        self.assertIsNone(choose_model(self.models, "image", "east", 70, 80))

    def test_tie_break_is_stable(self):
        duplicate = dict(self.models[0], id="apple")
        self.assertEqual(choose_model(self.models + [duplicate], "text", "east", 70, 80), "apple")


if __name__ == "__main__":
    unittest.main()
