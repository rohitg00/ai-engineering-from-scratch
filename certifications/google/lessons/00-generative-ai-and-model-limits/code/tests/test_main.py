from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lesson_main


ARTIFACT_PATH = Path(__file__).resolve().parent.parent.parent / "outputs" / "gen-ai-limit-assessment.json"


class TestGenAiLimitAssessment(unittest.TestCase):
    def setUp(self) -> None:
        self.record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_shipped_artifact_is_valid(self) -> None:
        self.assertEqual(lesson_main.validate_assessment(self.record), [])
        summary = lesson_main.summarize(self.record)
        self.assertEqual(summary["workloadCount"], 3)
        self.assertEqual(summary["byLayer"]["applications"], 2)

    def test_rejects_mismatched_mitigation_for_knowledge_cutoff(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][0]["identifiedLimits"][0]["mitigation"] = "prompt-engineering"
        errors = lesson_main.validate_assessment(broken)
        self.assertTrue(any("does not address 'knowledge-cutoff'" in err for err in errors))

    def test_rejects_low_data_quality_score(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][0]["dataProfile"]["qualityScores"]["completeness"] = 2
        errors = lesson_main.validate_assessment(broken)
        self.assertTrue(any("below minimum 3" in err for err in errors))

    def test_rejects_invalid_landscape_layer(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][1]["landscapeLayer"] = "hardware-only"
        errors = lesson_main.validate_assessment(broken)
        self.assertTrue(any("invalid landscapeLayer" in err for err in errors))

    def test_rejects_missing_mitigation_owner(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workloads"][2]["identifiedLimits"][0]["owner"] = ""
        errors = lesson_main.validate_assessment(broken)
        self.assertTrue(any("requires a named owner" in err for err in errors))


if __name__ == "__main__":
    unittest.main()
