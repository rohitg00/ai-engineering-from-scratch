# Regression tests for the local simulator.
# Lesson: certifications/google/lessons/63-process-optimization-and-cost/docs/en.md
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
        self.assertEqual(evaluate(self.fixture)["selected"], 'Risk-tiered review')

    def test_relaxing_technical_limit_can_change_choice(self):
        self.assertEqual(evaluate(self.fixture, limit=52)["selected"], 'Manual review for every job')

    def test_budget_cannot_override_failed_technical_gate(self):
        self.assertIsNone(evaluate(self.fixture, budget=3500)["selected"])

    def test_no_design_can_pass_when_budget_is_zero(self):
        self.assertIsNone(evaluate(self.fixture, budget=0)["selected"])

    def test_candidate_at_both_exact_bounds_passes(self):
        outcome = evaluate(self.fixture, limit=26, budget=7100)
        self.assertEqual(outcome["selected"], 'Replatform the entire workflow')

    def test_infeasible_candidates_report_a_reason(self):
        rejected = {item["name"]: item["misses"] for item in evaluate(self.fixture)["candidates"]}
        self.assertTrue(rejected['Manual review for every job'])
        self.assertTrue(rejected['Replatform the entire workflow'])


if __name__ == "__main__":
    unittest.main()
