"""Unit tests for the Google Cloud product-selection validator.

Lesson: certifications/google/lessons/30-google-cloud-product-selection/docs/en.md
"""

from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lab


class TestProductSelection(unittest.TestCase):
    def setUp(self) -> None:
        self.plan = json.loads(lab.ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_reference_plan_passes(self) -> None:
        self.assertEqual(lab.validate_plan(self.plan), [])

    def test_detects_overbuilding_office_productivity(self) -> None:
        bad = copy.deepcopy(self.plan)
        bad["scenarios"][0]["selectedProduct"] = "agent-platform"
        errors = lab.validate_plan(bad)
        self.assertTrue(any("workspace-gemini" in e for e in errors))

    def test_detects_notebooklm_for_production_api(self) -> None:
        bad = copy.deepcopy(self.plan)
        bad["scenarios"][3]["selectedProduct"] = "notebooklm"
        errors = lab.validate_plan(bad)
        self.assertTrue(any("production API" in e for e in errors))

    def test_routes_pretrained_api_for_low_custom_extraction(self) -> None:
        scenario = {
            "id": "invoice-ocr",
            "usePattern": "structured-domain-extraction",
            "customization": "low",
        }
        self.assertEqual(lab.expected_product(scenario), "pretrained-api")

    def test_summarize_lists_all_scenarios(self) -> None:
        summary = lab.summarize(self.plan)
        self.assertEqual(len(summary), 4)
        self.assertEqual(summary["sales-email-drafting"], "workspace-gemini")

    def test_routes_production_api_office_workload_to_agent_platform(self) -> None:
        scenario = {
            "id": "embedded-doc-api",
            "usePattern": "office-productivity",
            "customization": "low",
            "engineeringCapacity": "high",
            "requiresProductionApi": True,
            "selectedProduct": "agent-platform",
            "rationale": "Embedded customer-facing API requires Agent Platform governance.",
        }
        self.assertEqual(lab.expected_product(scenario), "agent-platform")
        self.assertEqual(lab.validate_plan({"scenarios": [scenario]}), [])


if __name__ == "__main__":
    unittest.main()
