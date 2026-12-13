"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/37-troubleshooting-genai-applications/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, diagnose


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_signal_required(self):
        self.plan["incidents"][0]["signal"] = ""
        self.assertIn('incident i1 needs the signal that was checked', validate(self.plan))

    def test_retry_unchanged_is_rejected(self):
        self.plan["incidents"][1]["fix"] = "retry-unchanged"
        self.assertIn('incident i2: retry-unchanged does not address the cause', validate(self.plan))

    def test_larger_model_for_retrieval_miss_is_rejected(self):
        self.plan["incidents"][3]["fix"] = "switch-to-larger-model"
        self.assertIn('incident i4: switch-to-larger-model does not address the cause', validate(self.plan))

    def test_iteration_cap_for_loop_is_rejected(self):
        self.plan["incidents"][4]["fix"] = "raise-iteration-cap"
        self.assertIn('incident i5: raise-iteration-cap does not address the cause', validate(self.plan))

    def test_wrong_fix_is_flagged(self):
        self.plan["incidents"][2]["fix"] = "trim-context"
        self.assertIn('incident i3 should apply raise-max-tokens', validate(self.plan))

    def test_eval_case_required(self):
        self.plan["incidents"][0]["added_to_eval_suite"] = False
        self.assertIn('incident i1 should become an evaluation case', validate(self.plan))

    def test_generic_validation_maps_to_fix_request(self):
        self.assertEqual(diagnose("ValidationException:bad-role"), "fix-request")

    def test_timeout_maps_to_shorter_request(self):
        self.assertEqual(diagnose("ModelTimeoutException"), "shorten-request")


    def test_non_string_signal_is_blocked(self):
        self.plan["incidents"][0]["signal"] = 5
        self.assertIn("incident i1 needs the signal that was checked", validate(self.plan))

if __name__ == "__main__":
    unittest.main()
