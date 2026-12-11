"""Companion code for:
certifications/google/lessons/00-generative-ai-and-model-limits/docs/en.md
Validates workload classification across ML approaches, the five-layer gen AI
stack, six data-quality dimensions, and foundation model limit mitigations.
Runs offline against the local assessment artifact with zero cloud credentials.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

VALID_CATEGORIES = {"create", "summarize", "discover", "automate"}
VALID_APPROACHES = {"generative-ai", "supervised-ml", "unsupervised-ml", "reinforcement-learning"}
VALID_LAYERS = {"infrastructure", "models", "platforms", "agents", "applications"}
DATA_QUALITY_KEYS = {"completeness", "consistency", "relevance", "availability", "cost", "format"}
ALLOWED_MITIGATIONS = {
    "knowledge-cutoff": {"grounding-rag", "search-grounding"},
    "hallucination": {"grounding-rag", "human-in-the-loop", "output-evaluation"},
    "bias-fairness": {"human-in-the-loop", "output-evaluation", "data-curation"},
    "data-dependency": {"data-curation", "drift-monitoring", "grounding-rag"},
    "edge-cases": {"prompt-engineering", "human-in-the-loop", "fine-tuning"},
}


def validate_assessment(record: dict[str, Any], min_quality: int = 3) -> list[str]:
    errors: list[str] = []
    workloads = record.get("workloads")
    if not isinstance(workloads, list) or not workloads:
        return ["workloads must be a non-empty list"]
    seen_ids: set[str] = set()
    for item in workloads:
        if not isinstance(item, dict):
            errors.append("each workload must be an object")
            continue
        wid = str(item.get("id", "")).strip()
        if not wid:
            errors.append("workload id is required")
        elif wid in seen_ids:
            errors.append(f"duplicate workload id: {wid}")
        seen_ids.add(wid)
        if item.get("category") not in VALID_CATEGORIES:
            errors.append(f"{wid}: invalid category {item.get('category')!r}")
        if item.get("mlApproach") not in VALID_APPROACHES:
            errors.append(f"{wid}: invalid mlApproach {item.get('mlApproach')!r}")
        if item.get("landscapeLayer") not in VALID_LAYERS:
            errors.append(f"{wid}: invalid landscapeLayer {item.get('landscapeLayer')!r}")
        profile = item.get("dataProfile")
        if not isinstance(profile, dict):
            errors.append(f"{wid}: missing dataProfile")
        else:
            if profile.get("structure") not in {"structured", "unstructured"}:
                errors.append(f"{wid}: structure must be structured or unstructured")
            if profile.get("labeling") not in {"labeled", "unlabeled"}:
                errors.append(f"{wid}: labeling must be labeled or unlabeled")
            scores = profile.get("qualityScores")
            if not isinstance(scores, dict) or DATA_QUALITY_KEYS - set(scores):
                errors.append(f"{wid}: qualityScores must cover all six data dimensions")
            else:
                for key in sorted(DATA_QUALITY_KEYS):
                    val = scores[key]
                    if not isinstance(val, int) or not 1 <= val <= 5:
                        errors.append(f"{wid}: quality score {key} must be an integer 1..5")
                    elif val < min_quality:
                        errors.append(f"{wid}: quality score {key}={val} is below minimum {min_quality}")
        limits = item.get("identifiedLimits")
        if not isinstance(limits, list) or not limits:
            errors.append(f"{wid}: must declare at least one limit and mitigation")
            continue
        for entry in limits:
            limit_name = entry.get("limit") if isinstance(entry, dict) else None
            mitigation = entry.get("mitigation") if isinstance(entry, dict) else None
            owner = entry.get("owner") if isinstance(entry, dict) else None
            if limit_name not in ALLOWED_MITIGATIONS:
                errors.append(f"{wid}: unknown model limit {limit_name!r}")
            elif mitigation not in ALLOWED_MITIGATIONS[limit_name]:
                errors.append(f"{wid}: mitigation {mitigation!r} does not address {limit_name!r}")
            if not isinstance(owner, str) or not owner.strip():
                errors.append(f"{wid}: every limit mitigation requires a named owner")
    return errors


def summarize(record: dict[str, Any]) -> dict[str, Any]:
    errors = validate_assessment(record)
    if errors:
        raise ValueError("; ".join(errors))
    by_layer: dict[str, int] = {}
    for item in record["workloads"]:
        layer = item["landscapeLayer"]
        by_layer[layer] = by_layer.get(layer, 0) + 1
    return {
        "organization": record.get("organization", ""),
        "workloadCount": len(record["workloads"]),
        "byLayer": by_layer,
    }


def main() -> int:
    artifact = Path(__file__).resolve().parent.parent / "outputs" / "gen-ai-limit-assessment.json"
    record = json.loads(artifact.read_text(encoding="utf-8"))
    summary = summarize(record)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
