"""Unit tests for the Generative AI Leader capstone rollout validator.

Lesson: certifications/google/lessons/34-leader-rollout-strategy-capstone/docs/en.md
"""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lab


class TestLeaderCapstone(unittest.TestCase):
    def setUp(self) -> None:
        self.blueprint = json.loads(lab.ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_reference_blueprint_is_board_ready(self) -> None:
        self.assertEqual(lab.validate_blueprint(self.blueprint), [])
        self.assertEqual(lab.summarize(self.blueprint)["status"], "board-ready")

    def test_rejects_missing_saif_control(self) -> None:
        bad = copy.deepcopy(self.blueprint)
        bad["saifControls"] = [c for c in bad["saifControls"] if c != "iam-least-privilege"]
        self.assertTrue(any("iam-least-privilege" in e for e in lab.validate_blueprint(bad)))

    def test_rejects_high_risk_wave_without_mandatory_hitl(self) -> None:
        bad = copy.deepcopy(self.blueprint)
        bad["waves"][2]["mandatoryHitl"] = False
        self.assertTrue(any("mandatoryHitl" in e for e in lab.validate_blueprint(bad)))

    def test_rejects_missing_stakeholder_signoff(self) -> None:
        bad = copy.deepcopy(self.blueprint)
        del bad["stakeholderSignoffs"]["security-legal"]
        self.assertTrue(any("security-legal" in e for e in lab.validate_blueprint(bad)))

    def test_rejects_non_positive_net_roi(self) -> None:
        bad = copy.deepcopy(self.blueprint)
        bad["projectedNetMonthlyValueUsd"] = 0
        self.assertTrue(any("projectedNetMonthlyValueUsd" in e for e in lab.validate_blueprint(bad)))

    def test_rejects_unknown_product_tier_and_missing_eval_or_grounding(self) -> None:
        bad = copy.deepcopy(self.blueprint)
        bad["waves"][0]["productTier"] = ["workspace-gemini", "agent-platform"]
        bad["waves"][1]["groundingStrategy"] = ""
        bad["waves"][2]["evaluationGate"] = ""
        errors = lab.validate_blueprint(bad)
        self.assertTrue(any("productTier" in e for e in errors))
        self.assertTrue(any("groundingStrategy" in e for e in errors))
        self.assertTrue(any("evaluationGate" in e for e in errors))


if __name__ == "__main__":
    unittest.main()
