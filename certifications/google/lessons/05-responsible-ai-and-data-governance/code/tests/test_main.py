from __future__ import annotations

import copy
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import main as lesson_main


ARTIFACT_PATH = Path(__file__).resolve().parent.parent.parent / "outputs" / "saif-governance-checklist.json"


class TestSaifGovernanceChecklist(unittest.TestCase):
    def setUp(self) -> None:
        self.record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))

    def test_shipped_governance_record_is_compliant(self) -> None:
        self.assertEqual(lesson_main.validate_governance(self.record), [])
        result = lesson_main.certify_governance(self.record)
        self.assertEqual(result["status"], "compliant")

    def test_rejects_raw_pii_without_privacy_control(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["privacyControl"] = "none"
        errors = lesson_main.validate_governance(broken)
        self.assertTrue(any("anonymization or pseudonymization" in err for err in errors))

    def test_rejects_broad_owner_iam_role(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["iam"]["usesBroadOwnerRole"] = True
        errors = lesson_main.validate_governance(broken)
        self.assertTrue(any("leastPrivilege" in err for err in errors))

    def test_rejects_disabled_security_command_center(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["securityTools"]["securityCommandCenter"] = False
        errors = lesson_main.validate_governance(broken)
        self.assertTrue(any("securityCommandCenter" in err for err in errors))

    def test_rejects_missing_fairness_audit(self) -> None:
        broken = copy.deepcopy(self.record)
        broken["responsibleAi"]["fairnessAuditCompleted"] = False
        errors = lesson_main.validate_governance(broken)
        self.assertTrue(any("fairnessAuditCompleted" in err for err in errors))


if __name__ == "__main__":
    unittest.main()
