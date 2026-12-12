"""Companion code for:
certifications/google/lessons/05-responsible-ai-and-data-governance/docs/en.md
Validates SAIF coverage, IAM least privilege, PII privacy controls
(anonymization or pseudonymization), Security Command Center monitoring,
and responsible AI transparency, fairness, and accountability gates.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

REQUIRED_SAIF = {
    "strong-foundations",
    "detection-and-response",
    "automated-defenses",
    "harmonized-controls",
    "adaptive-feedback-loops",
    "business-risk-context",
}
VALID_PRIVACY = {"anonymization", "pseudonymization", "none"}


def validate_governance(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if not isinstance(record.get("accountableOwner"), str) or not record["accountableOwner"].strip():
        errors.append("accountableOwner is required for AI accountability")
    privacy = record.get("privacyControl")
    if privacy not in VALID_PRIVACY:
        errors.append(f"invalid privacyControl {privacy!r}")
    elif record.get("containsPii") and privacy == "none":
        errors.append("workloads containing PII require anonymization or pseudonymization")
    iam = record.get("iam")
    if not isinstance(iam, dict) or not iam.get("leastPrivilege") or iam.get("usesBroadOwnerRole"):
        errors.append("IAM must enforce leastPrivilege and forbid broad owner roles")
    tools = record.get("securityTools")
    if not isinstance(tools, dict):
        errors.append("securityTools configuration is required")
    else:
        for key in ("securityCommandCenter", "workloadMonitoring", "secureByDesignInfra"):
            if not tools.get(key):
                errors.append(f"securityTools.{key} must be enabled")
    saif = set(record.get("saifElementsCovered", []))
    missing_saif = sorted(REQUIRED_SAIF - saif)
    if missing_saif:
        errors.append(f"missing SAIF elements: {missing_saif}")
    rai = record.get("responsibleAi")
    if not isinstance(rai, dict):
        errors.append("responsibleAi controls are required")
    else:
        for key in ("transparencyNotice", "fairnessAuditCompleted", "explainabilityEnabled"):
            if not rai.get(key):
                errors.append(f"responsibleAi.{key} must be true")
    return errors


def certify_governance(record: dict[str, Any]) -> dict[str, Any]:
    errors = validate_governance(record)
    if errors:
        raise ValueError("; ".join(errors))
    return {
        "workload": record["workload"],
        "status": "compliant",
        "owner": record["accountableOwner"],
        "privacyControl": record["privacyControl"],
    }


def main() -> int:
    artifact = Path(__file__).resolve().parent.parent / "outputs" / "saif-governance-checklist.json"
    record = json.loads(artifact.read_text(encoding="utf-8"))
    print(json.dumps(certify_governance(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
