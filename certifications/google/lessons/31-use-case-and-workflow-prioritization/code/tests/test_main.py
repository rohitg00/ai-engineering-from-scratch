"""Unit tests for the generative AI use-case portfolio validator.

Lesson: certifications/google/lessons/31-use-case-and-workflow-prioritization/docs/en.md
"""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lab


class TestUseCasePortfolio(unittest.TestCase):
    def setUp(self) -> None:
        self.portfolio = json.loads(lab.ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_reference_portfolio_passes(self) -> None:
        self.assertEqual(lab.validate_portfolio(self.portfolio), [])

    def test_rejects_low_data_readiness_as_quick_win(self) -> None:
        bad = copy.deepcopy(self.portfolio)
        bad["initiatives"][0]["dataReadiness"] = 2
        errors = lab.validate_portfolio(bad)
        self.assertTrue(any("fix-data-first" in e for e in errors))

    def test_rejects_high_risk_without_hitl_owner(self) -> None:
        bad = copy.deepcopy(self.portfolio)
        bad["initiatives"][1]["hitlOwner"] = ""
        errors = lab.validate_portfolio(bad)
        self.assertTrue(any("hitlOwner" in e for e in errors))

    def test_routes_deterministic_task_to_non_genai(self) -> None:
        candidate = {
            "id": "payroll-tax",
            "deterministicRulesSufficient": True,
            "businessImpact": 5,
            "dataReadiness": 5,
            "feasibility": 5,
        }
        self.assertEqual(lab.classify_candidate(candidate), "use-non-genai")

    def test_summarize_maps_all_four_buckets(self) -> None:
        summary = lab.summarize(self.portfolio)
        self.assertEqual(len(summary), 4)
        self.assertTrue(set(summary.values()).issubset(lab.VALID_BUCKETS))

    def test_defers_low_impact_and_low_feasibility_candidate(self) -> None:
        candidate = {
            "id": "low-value-experiment",
            "deterministicRulesSufficient": False,
            "businessImpact": 2,
            "dataReadiness": 4,
            "feasibility": 2,
        }
        self.assertEqual(lab.classify_candidate(candidate), "defer")


if __name__ == "__main__":
    unittest.main()
