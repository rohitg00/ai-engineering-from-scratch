"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/38-aip-scenario-strategy-and-review/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, domain_scores


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_all_domains_required(self):
        del self.plan["results"]["implementation-integration"]
        self.assertIn('record results for all five domains', validate(self.plan))

    def test_totals_must_match(self):
        self.plan["items"] = 25
        self.assertIn('domain totals must add up to the item count', validate(self.plan))

    def test_every_miss_logged(self):
        self.plan["misses"].pop()
        self.assertIn('log every miss: expected 5', validate(self.plan))

    def test_miss_needs_lesson(self):
        self.plan["misses"][0]["lesson"] = ""
        self.assertIn('miss d-03 needs the missed constraint and a lesson path', validate(self.plan))

    def test_unknown_domain_is_flagged(self):
        self.plan["misses"][0]["domain"] = "networking"
        self.assertIn('miss d-03 has an unknown domain', validate(self.plan))

    def test_weak_domain_needs_hours(self):
        self.plan["planned_hours"] = {}
        self.assertIn('ai-safety-security-governance is weak and needs at least 2.00 review hours', validate(self.plan))

    def test_scores_are_raw_fractions(self):
        self.assertEqual(domain_scores(self.plan)["ai-safety-security-governance"], 0.5)

    def test_misses_reconcile_per_domain(self):
        self.plan["misses"][0]["domain"] = "testing-validation-troubleshooting"
        self.assertIn('fm-integration-data-compliance logs 0 misses but its results show 1', validate(self.plan))

    def test_duplicate_miss_ids_are_flagged(self):
        self.plan["misses"][1] = dict(self.plan["misses"][0])
        self.assertIn('miss item IDs must be unique', validate(self.plan))

    def test_unknown_lesson_path_is_flagged(self):
        self.plan["misses"][0]["lesson"] = "certifications/aws/lessons/does-not-exist"
        self.assertIn('miss d-03 needs the missed constraint and a lesson path', validate(self.plan))


    def test_correct_above_total_is_blocked(self):
        result = self.plan["results"]["implementation-integration"]
        result["correct"] = result["total"] + 1
        self.assertEqual(validate(self.plan), ["each domain needs integer counts with 0 <= correct <= total"])

    def test_displayed_minimum_passes_when_entered(self):
        domain = "ai-safety-security-governance"
        self.plan["review_hours"] = 10.42
        self.plan["planned_hours"][domain] = 2.08
        self.assertIn(f"{domain} is weak and needs at least 2.09 review hours", validate(self.plan))
        self.plan["planned_hours"][domain] = 2.09
        self.assertFalse(any(i.startswith(domain) for i in validate(self.plan)))

    def test_infinite_or_negative_hours_are_blocked(self):
        message = "review_hours and planned_hours must be finite nonnegative numbers"
        self.plan["planned_hours"]["ai-safety-security-governance"] = float("inf")
        self.assertEqual(validate(self.plan), [message])
        self.plan["planned_hours"] = {}
        self.plan["review_hours"] = -10
        self.assertEqual(validate(self.plan), [message])

if __name__ == "__main__":
    unittest.main()
