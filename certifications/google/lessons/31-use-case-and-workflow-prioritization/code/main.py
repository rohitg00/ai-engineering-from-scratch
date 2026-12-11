"""Score and validate an enterprise generative AI use-case prioritization portfolio.

Lesson: certifications/google/lessons/31-use-case-and-workflow-prioritization/docs/en.md
Source: Google Cloud Generative AI Leader Exam Guide (checked 2026-12-11).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ARTIFACT_PATH = Path(__file__).resolve().parent.parent / "outputs" / "use-case-portfolio.json"

VALID_BUCKETS = {"quick-win", "strategic-bet", "fix-data-first", "use-non-genai", "defer"}


def classify_candidate(item: dict[str, Any]) -> str:
    if item.get("deterministicRulesSufficient"):
        return "use-non-genai"
    if item.get("dataReadiness", 0) < 3:
        return "fix-data-first"
    impact = item.get("businessImpact", 0)
    feasibility = item.get("feasibility", 0)
    if impact >= 4 and feasibility >= 4:
        return "quick-win"
    if impact < 4 and feasibility < 4:
        return "defer"
    return "strategic-bet"


def validate_portfolio(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    items = record.get("initiatives")
    if not isinstance(items, list) or not items:
        return ["initiatives must be a non-empty list"]
    for idx, item in enumerate(items):
        iid = item.get("id", f"initiative-{idx}")
        bucket = item.get("bucket")
        if bucket not in VALID_BUCKETS:
            errors.append(f"{iid}: invalid bucket {bucket!r}")
            continue
        expected = classify_candidate(item)
        if bucket != expected:
            errors.append(f"{iid}: bucket {bucket!r} does not match expected {expected!r}")
        if item.get("riskTier") == "high" and bucket in {"quick-win", "strategic-bet"} and not item.get("hitlOwner"):
            errors.append(f"{iid}: high-risk initiative requires a named hitlOwner")
        if not str(item.get("baselineKpi", "")).strip():
            errors.append(f"{iid}: baselineKpi is required")
    return errors


def summarize(record: dict[str, Any]) -> dict[str, str]:
    return {item["id"]: item["bucket"] for item in record.get("initiatives", [])}


def main() -> int:
    record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))
    errors = validate_portfolio(record)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1
    print(json.dumps(summarize(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
