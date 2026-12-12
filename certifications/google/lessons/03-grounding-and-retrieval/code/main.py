"""Companion code for:
certifications/google/lessons/03-grounding-and-retrieval/docs/en.md
Validates grounding and RAG pipeline choices across first-party, third-party,
and world data tiers, checking offering fit, ACL enforcement, freshness SLAs,
and citation rules offline.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

VALID_TIERS = {"first-party", "third-party", "world"}
VALID_OFFERINGS = {"prebuilt-rag-agent-search", "rag-apis", "grounding-google-search", "fine-tuning-only"}


def expected_offering(pipeline: dict[str, Any]) -> str:
    tier = pipeline.get("dataTier")
    if tier == "world":
        return "grounding-google-search"
    if pipeline.get("customPipelineNeeded"):
        return "rag-apis"
    return "prebuilt-rag-agent-search"


def validate_architecture(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    pipelines = record.get("pipelines")
    if not isinstance(pipelines, list) or not pipelines:
        return ["pipelines must be a non-empty list"]
    for item in pipelines:
        pid = str(item.get("id", "")).strip() or "unknown"
        tier = item.get("dataTier")
        offering = item.get("offering")
        if tier not in VALID_TIERS:
            errors.append(f"{pid}: invalid dataTier {tier!r}")
            continue
        if offering not in VALID_OFFERINGS:
            errors.append(f"{pid}: invalid offering {offering!r}")
            continue
        if item.get("factsChangeFrequently") and offering == "fine-tuning-only":
            errors.append(f"{pid}: dynamic facts require RAG grounding, not fine-tuning-only")
        if tier in {"first-party", "third-party"} and offering == "grounding-google-search":
            errors.append(f"{pid}: private or licensed data cannot use public grounding-google-search")
        if tier == "first-party" and not item.get("enforcesAcl"):
            errors.append(f"{pid}: first-party enterprise grounding must enforce document ACLs")
        want = expected_offering(item)
        if offering != want:
            errors.append(f"{pid}: expected offering {want!r} for dataTier={tier!r}, custom={item.get('customPipelineNeeded')!r}")
        if not item.get("requiresCitations"):
            errors.append(f"{pid}: grounded responses must require citations")
        fresh = item.get("freshnessHours")
        if not isinstance(fresh, int) or fresh <= 0 or fresh > 168:
            errors.append(f"{pid}: freshnessHours must be between 1 and 168")
    return errors


def summarize(record: dict[str, Any]) -> dict[str, str]:
    errors = validate_architecture(record)
    if errors:
        raise ValueError("; ".join(errors))
    return {item["id"]: item["offering"] for item in record["pipelines"]}


def main() -> int:
    artifact = Path(__file__).resolve().parent.parent / "outputs" / "grounding-architecture.json"
    record = json.loads(artifact.read_text(encoding="utf-8"))
    print(json.dumps(summarize(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
