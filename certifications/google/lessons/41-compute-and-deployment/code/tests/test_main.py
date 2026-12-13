"""Tests for the offline plan validator.

Lesson: certifications/google/lessons/41-compute-and-deployment/docs/en.md
"""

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

    def test_platform_mismatch(self):
        self.plan.update({"needs":"os-control"})
        self.assertIn("platform mismatch", validate(self.plan))

    def test_missing_release_artifact(self):
        self.plan.update({"artifact":""})
        self.assertIn("missing release artifact", validate(self.plan))

    def test_vm_access_policy(self):
        self.plan.update({"needs":"os-control","target":"Compute Engine"})
        self.assertIn("VM access policy", validate(self.plan))

    def test_spot_interruption_risk(self):
        self.plan.update({"spot":True})
        self.assertIn("Spot interruption risk", validate(self.plan))

    def test_gke_mode_is_missing(self):
        self.plan.update({"needs":"kubernetes-api","target":"GKE"})
        self.assertIn("GKE mode is missing", validate(self.plan))

    def test_event_retry_safety(self):
        self.plan.update({"needs":"event-function","target":"Cloud Run functions","event_trigger":"Pub/Sub"})
        self.assertIn("event retry safety", validate(self.plan))

    def test_gpu_support_was_not_checked(self):
        self.plan.update({"requires_gpu":True})
        self.assertIn("GPU support was not checked", validate(self.plan))


if __name__ == "__main__":
    unittest.main()
