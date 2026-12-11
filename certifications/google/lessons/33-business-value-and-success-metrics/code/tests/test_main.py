"""Unit tests for the generative AI business value and ROI validator.

Lesson: certifications/google/lessons/33-business-value-and-success-metrics/docs/en.md
"""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lab


class TestBusinessValueCase(unittest.TestCase):
    def setUp(self) -> None:
        self.case = json.loads(lab.ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_reference_case_passes(self) -> None:
        self.assertEqual(lab.validate_value_case(self.case), [])

    def test_rejects_negative_net_value(self) -> None:
        bad = copy.deepcopy(self.case)
        bad["monthlyCostsUsd"]["inferenceApi"] = 80000
        self.assertTrue(any("netMonthlyValueUsd" in e for e in lab.validate_value_case(bad)))

    def test_rejects_slow_payback(self) -> None:
        bad = copy.deepcopy(self.case)
        bad["implementationCostUsd"] = 500000
        self.assertTrue(any("paybackMonths" in e for e in lab.validate_value_case(bad)))

    def test_rejects_missing_finops_guardrails(self) -> None:
        bad = copy.deepcopy(self.case)
        bad["finopsGuardrails"] = []
        self.assertTrue(any("finopsGuardrails" in e for e in lab.validate_value_case(bad)))

    def test_compute_metrics_accounts_for_acceptance_rate(self) -> None:
        metrics = lab.compute_metrics(self.case)
        self.assertGreater(metrics["netMonthlyValueUsd"], 0)
        self.assertLess(metrics["paybackMonths"], self.case["maxPaybackMonths"])


if __name__ == "__main__":
    unittest.main()
