from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lesson_main


ARTIFACT_PATH = Path(__file__).resolve().parent.parent.parent / "outputs" / "model-selection-matrix.json"


class TestModelSelectionMatrix(unittest.TestCase):
    def setUp(self) -> None:
        self.record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_shipped_matrix_is_valid(self) -> None:
        self.assertEqual(lesson_main.validate_matrix(self.record), [])
        summary = lesson_main.select_summary(self.record)
        self.assertEqual(summary["multimodal-catalog-qa"], "gemini-flash-tier")
        self.assertEqual(summary["campaign-video-generator"], "veo-managed")
        self.assertEqual(summary["isolated-warehouse-classifier"], "gemma-self-hosted")

    def test_rejects_overspending_when_cheaper_model_passes(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][0]["selectedModel"] = "gemini-pro-tier"
        errors = lesson_main.validate_matrix(broken)
        self.assertTrue(any("least costly passing model" in err for err in errors))

    def test_rejects_modality_mismatch(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][1]["selectedModel"] = "imagen-managed"
        errors = lesson_main.validate_matrix(broken)
        self.assertTrue(any("least costly passing model" in err for err in errors))

    def test_rejects_open_weight_violation(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][2]["candidates"][0]["openWeights"] = False
        errors = lesson_main.validate_matrix(broken)
        self.assertTrue(any("no candidate model passes all gates" in err for err in errors))

    def test_rejects_invalid_verification_date(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["verifiedOn"] = "not-a-date"
        errors = lesson_main.validate_matrix(broken)
        self.assertTrue(any("verifiedOn must be an ISO date" in err for err in errors))


if __name__ == "__main__":
    unittest.main()
