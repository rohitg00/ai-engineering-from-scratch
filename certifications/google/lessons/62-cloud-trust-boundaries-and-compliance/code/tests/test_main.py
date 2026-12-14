# Regression tests for the local simulator.
# Lesson: certifications/google/lessons/62-cloud-trust-boundaries-and-compliance/docs/en.md
# Guide: https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf
# Inputs and expected results are synthetic; no cloud account is required.

import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import OUTPUT, evaluate


class DecisionTest(unittest.TestCase):
    def setUp(self):
        self.fixture = json.loads(OUTPUT.read_text(encoding="utf-8"))

    def test_fixture_selects_cheapest_eligible_option(self):
        self.assertEqual(evaluate(self.fixture)["selected"], 'Scoped identities and perimeter')

    def test_relaxing_technical_limit_can_change_choice(self):
        self.assertEqual(evaluate(self.fixture, limit=4)["selected"], 'Shared broad roles')

    def test_budget_cannot_override_failed_technical_gate(self):
        self.assertIsNone(evaluate(self.fixture, budget=2700)["selected"])

    def test_no_design_can_pass_when_budget_is_zero(self):
        self.assertIsNone(evaluate(self.fixture, budget=0)["selected"])

    def test_candidate_at_both_exact_bounds_passes(self):
        outcome = evaluate(self.fixture, limit=0, budget=6400)
        self.assertEqual(outcome["selected"], 'Scoped identities and perimeter')

    def test_infeasible_candidates_report_a_reason(self):
        rejected = {item["name"]: item["misses"] for item in evaluate(self.fixture)["candidates"]}
        self.assertTrue(rejected['Shared broad roles'])
        self.assertTrue(rejected['Dedicated isolated stack'])


if __name__ == "__main__":
    unittest.main()
