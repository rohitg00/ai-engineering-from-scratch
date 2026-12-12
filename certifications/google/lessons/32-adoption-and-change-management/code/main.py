"""Validate a generative AI adoption and change-management readiness plan.

Lesson: certifications/google/lessons/32-adoption-and-change-management/docs/en.md
Source: Google Cloud Generative AI Leader Exam Guide (checked 2026-12-11).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ARTIFACT_PATH = Path(__file__).resolve().parent.parent / "outputs" / "adoption-change-plan.json"

REQUIRED_ROLES = {"executives", "champions", "practitioners", "governance"}


def validate_adoption_plan(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if not str(record.get("executiveSponsor", "")).strip():
        errors.append("executiveSponsor is required")
    if not record.get("acceptableUsePolicyPublished"):
        errors.append("acceptableUsePolicyPublished must be true before rollout")
    if not str(record.get("approvedEnterpriseTool", "")).strip():
        errors.append("approvedEnterpriseTool is required to prevent shadow AI")
    tracks = record.get("trainingTracks")
    if not isinstance(tracks, list) or not tracks:
        errors.append("trainingTracks must be a non-empty list")
    else:
        covered = {t.get("role") for t in tracks if isinstance(t, dict)}
        missing = REQUIRED_ROLES - covered
        if missing:
            errors.append(f"trainingTracks missing roles: {sorted(missing)}")
        for t in tracks:
            if not isinstance(t, dict) or t.get("hours", 0) <= 0:
                errors.append("each training track must have positive hours")
    cadence = record.get("feedbackCadenceDays", 0)
    if not isinstance(cadence, int) or cadence <= 0 or cadence > 30:
        errors.append("feedbackCadenceDays must be between 1 and 30 days")
    if record.get("championRatio", 0) <= 0:
        errors.append("championRatio must be positive")
    return errors


def summarize(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "program": record.get("programName", ""),
        "sponsor": record.get("executiveSponsor", ""),
        "rolesCovered": len(record.get("trainingTracks", [])),
        "feedbackCadenceDays": record.get("feedbackCadenceDays", 0),
    }


def main() -> int:
    record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))
    errors = validate_adoption_plan(record)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1
    print(json.dumps(summarize(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
