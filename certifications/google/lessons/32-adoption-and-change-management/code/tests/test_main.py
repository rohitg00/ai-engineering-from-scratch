"""Unit tests for the adoption and change-management validator.

Lesson: certifications/google/lessons/32-adoption-and-change-management/docs/en.md
"""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lab


class TestAdoptionPlan(unittest.TestCase):
    def setUp(self) -> None:
        self.plan = json.loads(lab.ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self) -> None:
        self.assertEqual(lab.validate_adoption_plan(self.plan), [])

    def test_rejects_unpublished_policy(self) -> None:
        bad = copy.deepcopy(self.plan)
        bad["acceptableUsePolicyPublished"] = False
        self.assertTrue(any("acceptableUsePolicyPublished" in e for e in lab.validate_adoption_plan(bad)))

    def test_rejects_missing_role_track(self) -> None:
        bad = copy.deepcopy(self.plan)
        bad["trainingTracks"] = [t for t in bad["trainingTracks"] if t["role"] != "champions"]
        self.assertTrue(any("champions" in e for e in lab.validate_adoption_plan(bad)))

    def test_rejects_slow_feedback_cadence(self) -> None:
        bad = copy.deepcopy(self.plan)
        bad["feedbackCadenceDays"] = 90
        self.assertTrue(any("feedbackCadenceDays" in e for e in lab.validate_adoption_plan(bad)))

    def test_summarize_reports_sponsor_and_roles(self) -> None:
        summary = lab.summarize(self.plan)
        self.assertEqual(summary["rolesCovered"], 4)
        self.assertEqual(summary["feedbackCadenceDays"], 14)


if __name__ == "__main__":
    unittest.main()
