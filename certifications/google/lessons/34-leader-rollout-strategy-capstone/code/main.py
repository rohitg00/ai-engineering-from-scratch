"""Validate a four-domain Generative AI Leader executive rollout capstone blueprint.

Lesson: certifications/google/lessons/34-leader-rollout-strategy-capstone/docs/en.md
Source: Google Cloud Generative AI Leader Exam Guide (checked 2026-12-11).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ARTIFACT_PATH = Path(__file__).resolve().parent.parent / "outputs" / "executive-rollout-blueprint.json"

REQUIRED_STAKEHOLDERS = {"executive-sponsor", "security-legal", "data-platform", "department-champions"}
REQUIRED_SAIF = {"iam-least-privilege", "security-command-center", "privacy-controls", "hitl-accountability"}
VALID_PRODUCT_TIERS = {"workspace-gemini", "notebooklm", "gemini-enterprise", "pretrained-api", "agent-platform"}
GROUNDED_TIERS = {"gemini-enterprise", "agent-platform"}


def validate_blueprint(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if not str(record.get("organization", "")).strip():
        errors.append("organization is required")
    stakeholders = set(record.get("stakeholderSignoffs", {}).keys())
    missing_sh = REQUIRED_STAKEHOLDERS - stakeholders
    if missing_sh:
        errors.append(f"missing stakeholderSignoffs: {sorted(missing_sh)}")
    for role, owner in record.get("stakeholderSignoffs", {}).items():
        if not str(owner).strip():
            errors.append(f"stakeholder {role} must have a named owner")
    saif = set(record.get("saifControls", []))
    missing_saif = REQUIRED_SAIF - saif
    if missing_saif:
        errors.append(f"missing SAIF controls: {sorted(missing_saif)}")
    waves = record.get("waves")
    if not isinstance(waves, list) or len(waves) < 3:
        errors.append("waves must contain at least 3 phased rollout waves")
    else:
        orders = [w.get("order") for w in waves]
        if orders != list(range(1, len(waves) + 1)):
            errors.append("waves must be ordered sequentially starting at 1")
        for w in waves:
            wid = w.get("id", "wave")
            tier = w.get("productTier")
            if not isinstance(tier, str) or tier not in VALID_PRODUCT_TIERS:
                errors.append(f"{wid}: productTier must be one of {sorted(VALID_PRODUCT_TIERS)}")
            if not str(w.get("exitGateKpi", "")).strip():
                errors.append(f"{wid}: exitGateKpi is required")
            if not str(w.get("evaluationGate", "")).strip():
                errors.append(f"{wid}: evaluationGate is required")
            if isinstance(tier, str) and tier in GROUNDED_TIERS and not str(w.get("groundingStrategy", "")).strip():
                errors.append(f"{wid}: groundingStrategy is required for {tier}")
            if w.get("riskTier") == "high" and not w.get("mandatoryHitl"):
                errors.append(f"{wid}: high-risk wave requires mandatoryHitl=true")
    if float(record.get("projectedNetMonthlyValueUsd", 0)) <= 0:
        errors.append("projectedNetMonthlyValueUsd must be positive")
    if not record.get("acceptableUsePolicyPublished"):
        errors.append("acceptableUsePolicyPublished must be true")
    return errors


def summarize(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "organization": record.get("organization", ""),
        "waveCount": len(record.get("waves", [])),
        "stakeholders": len(record.get("stakeholderSignoffs", {})),
        "projectedNetMonthlyValueUsd": record.get("projectedNetMonthlyValueUsd", 0),
        "status": "board-ready" if not validate_blueprint(record) else "needs-remediation",
    }


def main() -> int:
    record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))
    errors = validate_blueprint(record)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1
    print(json.dumps(summarize(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
