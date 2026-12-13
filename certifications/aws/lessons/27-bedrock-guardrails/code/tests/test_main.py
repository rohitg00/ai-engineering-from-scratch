"""Tests for the offline lesson checker.

Lesson: certifications/aws/lessons/27-bedrock-guardrails/docs/en.md
"""

import copy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import DEFAULT_PLAN, validate, apply


class LessonTests(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(DEFAULT_PLAN.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self):
        self.assertEqual(validate(self.plan), [])

    def test_input_only_is_flagged(self):
        self.plan["policy"]["applies_to"] = ["input"]
        self.assertIn('apply the guardrail to both inputs and outputs', validate(self.plan))

    def test_prompt_attack_required(self):
        self.plan["policy"]["prompt_attack_phrases"] = []
        self.plan["cases"] = [c for c in self.plan["cases"] if c["id"] != "b1"]
        self.assertIn('enable prompt attack detection', validate(self.plan))

    def test_grounding_threshold_range(self):
        self.plan["policy"]["grounding_threshold"] = 0.2
        self.assertIn('set a grounding threshold between 0.5 and 0.95', validate(self.plan))

    def test_blocked_message_required(self):
        self.plan["policy"]["blocked_message"] = ""
        self.assertIn('configure a blocked-content message', validate(self.plan))

    def test_draft_in_production_is_flagged(self):
        self.plan["production_version"] = "DRAFT"
        self.assertIn('production must use a numbered guardrail version', validate(self.plan))

    def test_low_threshold_lets_hallucination_through(self):
        self.plan["policy"]["grounding_threshold"] = 0.3
        self.assertIn('case b3 expected blocked: ungrounded got allowed', validate(self.plan))

    def test_phone_block_wins_over_email_mask(self):
        case = {"id": "x1", "source": "input", "text": "Email ana@example.com or call 555-201-3344"}
        self.assertEqual(apply(self.plan, case), "blocked: PHONE")

    def test_grounding_check_runs_after_email_mask(self):
        case = {"id": "x2", "source": "output", "text": "Approved, we emailed ana@example.com", "grounding": 0.2}
        self.assertEqual(apply(self.plan, case), "blocked: ungrounded")

    def test_blocking_email_changes_behavior(self):
        self.plan["policy"]["pii"]["EMAIL"] = "block"
        self.assertIn('case a4 expected masked got blocked: EMAIL', validate(self.plan))

    def test_unsupported_pii_action_is_flagged(self):
        self.plan["policy"]["pii"]["EMAIL"] = "blok"
        self.assertIn('PII entity EMAIL needs a supported type and a block or mask action', validate(self.plan))

    def test_phrase_filter_matches(self):
        self.plan["policy"]["words"].append("secret phrase")
        self.assertEqual(apply(self.plan, {"id": "p1", "source": "input", "text": "the secret phrase is here"}), "blocked: word")

    def test_non_numeric_version_is_flagged(self):
        self.plan["production_version"] = "banana"
        self.assertIn('production must use a numbered guardrail version', validate(self.plan))

    def test_word_ending_in_punctuation_is_blocked(self):
        self.plan["policy"]["words"].append("C++")
        case = {"source": "input", "text": "Explain C++ today."}
        self.assertEqual(apply(self.plan, case), "blocked: word")


    def test_text_grounding_threshold_is_blocked(self):
        self.plan["policy"]["grounding_threshold"] = "0.75"
        self.assertIn("set a grounding threshold between 0.5 and 0.95", validate(self.plan))

    def test_phrases_match_whole_words_case_insensitively(self):
        self.plan["policy"]["denied_topics"] = {"advice": ["Should I Invest"]}
        ask = {"source": "input", "text": "should i invest now?"}
        near = {"source": "input", "text": "should i investigate this?"}
        self.assertEqual(apply(self.plan, ask), "blocked: topic advice")
        self.assertNotEqual(apply(self.plan, near), "blocked: topic advice")

if __name__ == "__main__":
    unittest.main()
