"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/15-data-validation-and-multimodal-inputs/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, decide, to_converse


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_audio_must_be_transcribed(self):
        self.plan["routes"]["audio"] = "normalize"
        self.assertIn('route every modality to its own path, and audio through transcription', validate(self.plan))

    def test_quarantine_location_required(self):
        self.plan["quarantine_prefix"] = ""
        self.assertIn('failed records need an S3 quarantine location', validate(self.plan))

    def test_metrics_required(self):
        self.plan["metrics"] = ["records_processed"]
        self.assertIn('publish pass rate and failure reason metrics', validate(self.plan))

    def test_loose_alarm_is_blocked(self):
        self.plan["alarm_below_pass_rate"] = 0.5
        self.assertIn('alarm when the pass rate drops below a fraction between 0.9 and 1', validate(self.plan))

    def test_wrong_expectation_is_reported(self):
        self.plan["records"][1]["expected"] = "pass: multimodal"
        self.assertIn('record img-1 decision differs from expected', validate(self.plan))

    def test_unsupported_type_is_quarantined(self):
        self.assertEqual(decide(self.plan, {"id": "x", "type": "video", "source": "s", "owner": "o"}), "quarantine: unsupported type")

    def test_converse_shape_has_user_turn(self):
        body = to_converse("Summarize", "You are an adjuster assistant")
        self.assertEqual(body["messages"][0]["role"], "user")
        self.assertEqual(body["system"][0]["text"], "You are an adjuster assistant")

    def test_missing_size_is_quarantined(self):
        del self.plan["records"][0]["size_mb"]
        self.assertEqual(decide(self.plan, self.plan["records"][0]), "quarantine: invalid size")

    def test_missing_text_route_does_not_crash(self):
        del self.plan["routes"]["text"]
        self.assertIn('define routes and rules before checking records', validate(self.plan))


if __name__ == "__main__":
    unittest.main()
