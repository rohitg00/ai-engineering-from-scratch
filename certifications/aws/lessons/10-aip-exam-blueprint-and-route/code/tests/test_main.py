"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/10-aip-exam-blueprint-and-route/docs/en.md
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

    def test_wrong_item_count_is_blocked(self):
        self.plan["exam"]["items"] = 85
        self.assertIn('exam fact items must be 75', validate(self.plan))

    def test_missing_verification_date_is_blocked(self):
        self.plan["verified"] = ""
        self.assertIn('record the guide version and verification date', validate(self.plan))

    def test_missing_domain_is_blocked(self):
        self.plan["domains"].pop()
        self.assertIn('plan must cover exactly the five AIP-C01 domains', validate(self.plan))

    def test_hours_must_add_up(self):
        self.plan["domains"][0]["hours"] = 30
        self.assertIn('domain hours must add up to total_hours', validate(self.plan))

    def test_weak_domain_cannot_fall_below_weight_share(self):
        self.plan["domains"][0]["hours"] = 14
        self.plan["domains"][2]["hours"] = 17
        self.assertIn('fm-integration-data-compliance is below its minimum of 18.6 hours', validate(self.plan))

    def test_short_mock_is_blocked(self):
        self.plan["mocks"][1]["minutes"] = 120
        self.assertIn('schedule two full-length mocks at 75 items and 180 minutes', validate(self.plan))

    def test_zero_hour_plan_is_flagged(self):
        self.plan["total_hours"] = 0
        for domain in self.plan["domains"]:
            domain["hours"] = 0
        self.assertIn('total_hours must be a positive number', validate(self.plan))

    def test_missing_domain_id_is_reported(self):
        del self.plan["domains"][0]["id"]
        self.assertIn('plan must cover exactly the five AIP-C01 domains', validate(self.plan))


if __name__ == "__main__":
    unittest.main()
