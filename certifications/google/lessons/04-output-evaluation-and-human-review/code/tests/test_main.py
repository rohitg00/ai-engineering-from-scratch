from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lesson_main


ARTIFACT_PATH = Path(__file__).resolve().parent.parent.parent / "outputs" / "eval-hitl-gate.json"


class TestEvalHitlGate(unittest.TestCase):
    def setUp(self) -> None:
        self.record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_shipped_release_gate_passes(self) -> None:
        self.assertEqual(lesson_main.validate_gate(self.record), [])
        result = lesson_main.evaluate_release(self.record)
        self.assertEqual(result["status"], "approved")
        self.assertEqual(result["workflowCount"], 3)

    def test_rejects_auto_approve_for_high_consequence_workflow(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workflows"][2]["hitlMode"] = "auto-approve"
        errors = lesson_main.validate_gate(broken)
        self.assertTrue(any("requires HITL" in err for err in errors))

    def test_rejects_groundedness_regression(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["workflows"][1]["scores"]["groundedness"] = 0.85
        errors = lesson_main.validate_gate(broken)
        self.assertTrue(any("groundedness 0.85 below gate" in err for err in errors))

    def test_rejects_missing_version_pin(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["release"]["promptVersion"] = ""
        errors = lesson_main.validate_gate(broken)
        self.assertTrue(any("release.promptVersion" in err for err in errors))

    def test_rejects_disabled_drift_monitoring(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["monitoring"]["driftMonitoringEnabled"] = False
        errors = lesson_main.validate_gate(broken)
        self.assertTrue(any("driftMonitoringEnabled" in err for err in errors))


if __name__ == "__main__":
    unittest.main()
