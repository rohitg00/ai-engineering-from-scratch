"""Tests for the offline plan validator.

Lesson: certifications/google/lessons/44-operating-cloud-solutions/docs/en.md
"""

import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, recommend


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_decision_does_not_match_the_incident_evidence(self):
        self.plan.update({"decision":"increase-instances"})
        self.assertIn("decision does not match the incident evidence", validate(self.plan))

    def test_invalid_counts(self):
        for field, value in (("canary_errors", -1), ("stable_errors", 101), ("canary_requests", 50.5)):
            with self.subTest(field=field, value=value):
                plan = {**self.plan, "decision": "continue-canary", field: value}
                self.assertIn("error and request counts are inconsistent", validate(plan))

    def test_restore_readiness_is_unverified(self):
        self.plan.update({"backup_restore_verified":False})
        self.assertIn("restore readiness is unverified", validate(self.plan))

    def test_provider_incident(self):
        self.plan.update({"service_incident":True})
        self.assertEqual(recommend(self.plan), "check-provider-incident")

    def test_low_sample(self):
        self.plan.update({"canary_requests":1})
        self.assertEqual(recommend(self.plan), "collect-samples")

    def test_shared_regression(self):
        self.plan.update({"stable_errors":15})
        self.assertEqual(recommend(self.plan), "investigate-shared-dependencies")

    def test_healthy_canary(self):
        self.plan.update({"canary_errors":1})
        self.assertEqual(recommend(self.plan), "continue-canary")


if __name__ == "__main__":
    unittest.main()
