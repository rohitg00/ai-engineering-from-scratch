"""Companion code for:
certifications/google/lessons/04-output-evaluation-and-human-review/docs/en.md
Validates output evaluation scores, release version pins, drift monitoring,
KPIs, and consequence-appropriate human-in-the-loop (HITL) review tiers
against offline release-gate fixtures.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

REQUIRED_HITL = {
    "low": {"auto-approve", "sampled-audit", "mandatory-hitl"},
    "medium": {"sampled-audit", "mandatory-hitl"},
    "high": {"mandatory-hitl"},
}


def validate_gate(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    release = record.get("release")
    if not isinstance(release, dict):
        errors.append("release version pins are required")
    else:
        for key in ("modelVersion", "promptVersion", "evalDatasetVersion"):
            if not isinstance(release.get(key), str) or not release[key].strip():
                errors.append(f"release.{key} must be a non-empty version pin")
    monitoring = record.get("monitoring")
    if not isinstance(monitoring, dict) or not monitoring.get("driftMonitoringEnabled"):
        errors.append("driftMonitoringEnabled must be true for production releases")
    elif not isinstance(monitoring.get("cadenceHours"), int) or monitoring["cadenceHours"] <= 0:
        errors.append("monitoring.cadenceHours must be a positive integer")
    gates = record.get("gates")
    workflows = record.get("workflows")
    if not isinstance(gates, dict) or not isinstance(workflows, list) or not workflows:
        return errors + ["gates and non-empty workflows are required"]
    for item in workflows:
        wid = str(item.get("id", "")).strip() or "unknown"
        consequence = item.get("consequence")
        hitl = item.get("hitlMode")
        if consequence not in REQUIRED_HITL:
            errors.append(f"{wid}: invalid consequence {consequence!r}")
        elif hitl not in REQUIRED_HITL[consequence]:
            errors.append(f"{wid}: consequence={consequence!r} requires HITL in {sorted(REQUIRED_HITL[consequence])}, found {hitl!r}")
        if not isinstance(item.get("reviewerRole"), str) or not item["reviewerRole"].strip():
            errors.append(f"{wid}: reviewerRole is required")
        if not isinstance(item.get("kpi"), str) or not item["kpi"].strip():
            errors.append(f"{wid}: business kpi is required")
        scores = item.get("scores")
        if not isinstance(scores, dict):
            errors.append(f"{wid}: missing eval scores")
            continue
        if scores.get("groundedness", 0) < gates.get("minGroundedness", 1):
            errors.append(f"{wid}: groundedness {scores.get('groundedness')} below gate {gates.get('minGroundedness')}")
        if scores.get("completeness", 0) < gates.get("minCompleteness", 1):
            errors.append(f"{wid}: completeness {scores.get('completeness')} below gate {gates.get('minCompleteness')}")
        if scores.get("safety", 0) < gates.get("minSafety", 1):
            errors.append(f"{wid}: safety {scores.get('safety')} below gate {gates.get('minSafety')}")
        if scores.get("p95LatencyMs", 10**9) > gates.get("maxP95LatencyMs", 0):
            errors.append(f"{wid}: p95LatencyMs {scores.get('p95LatencyMs')} exceeds gate {gates.get('maxP95LatencyMs')}")
    return errors


def evaluate_release(record: dict[str, Any]) -> dict[str, Any]:
    errors = validate_gate(record)
    if errors:
        raise ValueError("; ".join(errors))
    return {
        "status": "approved",
        "release": record["release"],
        "workflowCount": len(record["workflows"]),
    }


def main() -> int:
    artifact = Path(__file__).resolve().parent.parent / "outputs" / "eval-hitl-gate.json"
    record = json.loads(artifact.read_text(encoding="utf-8"))
    print(json.dumps(evaluate_release(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
