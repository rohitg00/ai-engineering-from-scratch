"""Companion code for:
certifications/google/lessons/01-gemini-models-and-model-selection/docs/en.md
Validates Google foundation model selection decisions across Gemini, Gemma,
Imagen, and Veo against modality, context, open-weight, latency, quality,
and cost gates using offline benchmark fixtures.
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from typing import Any

VALID_FAMILIES = {"gemini", "gemma", "imagen", "veo", "partner"}


def _passes_gates(candidate: dict[str, Any], req: dict[str, Any]) -> bool:
    if candidate.get("modality") != req.get("modality"):
        return False
    if candidate.get("contextTokens", 0) < req.get("minContextTokens", 0):
        return False
    if req.get("requireOpenWeights") and not candidate.get("openWeights"):
        return False
    if candidate.get("qualityScore", 0) < req.get("minQuality", 100):
        return False
    if candidate.get("latencyMs", 10**9) > req.get("maxLatencyMs", 0):
        return False
    if "maxCostUnits" in req and candidate.get("costUnits", 10**9) > req["maxCostUnits"]:
        return False
    return True


def validate_matrix(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    try:
        date.fromisoformat(str(record.get("verifiedOn", "")))
    except ValueError:
        errors.append("verifiedOn must be an ISO date")
    sources = record.get("officialSources")
    if not isinstance(sources, list) or len(sources) < 2 or not all(isinstance(s, str) and s.startswith("https://") for s in sources):
        errors.append("at least two HTTPS officialSources are required")
    workloads = record.get("workloads")
    if not isinstance(workloads, list) or not workloads:
        return errors + ["workloads must be a non-empty list"]
    for item in workloads:
        wid = str(item.get("id", "")).strip() or "unknown"
        req = item.get("requirements")
        candidates = item.get("candidates")
        if not isinstance(req, dict) or not isinstance(candidates, list) or len(candidates) < 2:
            errors.append(f"{wid}: requires requirements and at least two candidates")
            continue
        if not isinstance(req.get("requireOpenWeights"), bool):
            errors.append(f"{wid}: requireOpenWeights must be an explicit boolean")
            continue
        for cand in candidates:
            if cand.get("family") not in VALID_FAMILIES:
                errors.append(f"{wid}: invalid family {cand.get('family')!r}")
        passing = [c for c in candidates if _passes_gates(c, req)]
        if not passing:
            errors.append(f"{wid}: no candidate model passes all gates")
            continue
        best = min(passing, key=lambda c: (c.get("costUnits", 999), c.get("latencyMs", 999999)))
        if item.get("selectedModel") != best.get("id"):
            errors.append(f"{wid}: selectedModel {item.get('selectedModel')!r} should be least costly passing model {best.get('id')!r}")
    return errors


def select_summary(record: dict[str, Any]) -> dict[str, str]:
    errors = validate_matrix(record)
    if errors:
        raise ValueError("; ".join(errors))
    return {item["id"]: item["selectedModel"] for item in record["workloads"]}


def main() -> int:
    artifact = Path(__file__).resolve().parent.parent / "outputs" / "model-selection-matrix.json"
    record = json.loads(artifact.read_text(encoding="utf-8"))
    print(json.dumps(select_summary(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
