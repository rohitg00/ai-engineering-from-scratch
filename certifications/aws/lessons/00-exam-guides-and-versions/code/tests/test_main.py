# Offline tests for the AWS shared core scenario.
# Lesson: certifications/aws/lessons/00-exam-guides-and-versions/docs/en.md
# Reference: https://aws.amazon.com/certification/policies/before-testing/
# All fixtures are synthetic; no AWS services are called.

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import review_booking


class LessonTests(unittest.TestCase):
    guide = {"code": "DVA-C03", "languages": ["English"], "stage": "standard"}

    def test_old_edition(self):
        self.assertEqual(review_booking("DVA-C02", self.guide, "English"), "wrong guide edition")

    def test_edition_and_language_match(self):
        self.assertEqual(review_booking("DVA-C03", self.guide, "English"), "edition and language match")

    def test_unknown_language(self):
        self.assertEqual(review_booking("DVA-C03", self.guide, "Korean"), "check language availability")

    def test_beta(self):
        self.assertEqual(review_booking("DVA-C03", dict(self.guide, stage="beta"), "English"),
                         "confirm beta booking details")

    def test_version_checked_before_status(self):
        self.assertEqual(review_booking("DVA-C02", dict(self.guide, stage="beta"), "English"),
                         "wrong guide edition")


if __name__ == "__main__":
    unittest.main()
