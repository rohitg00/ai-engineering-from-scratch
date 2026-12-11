"""Validate a multimodal Cloud Storage ingestion and structured-output spec.

Companion validator for
certifications/google/lessons/28-multimodal-and-structured-agent-inputs/docs/en.md.
Checks GCS URI transport, per-modality budget limits, provenance locators,
and bounded schema-repair retries.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "multimodal-pipeline-spec.json"
REQUIRED_PROVENANCE = {
    "video": "timestamp_range_sec",
    "audio": "timestamp_range_sec",
    "pdf": "page_number",
    "image": "image_id",
}


def validate_pipeline(spec: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if spec.get("transport") != "gcs_uri":
        findings.append("transport must be gcs_uri rather than inline payloads")
    prefix = spec.get("allowed_uri_prefix", "")
    if not isinstance(prefix, str) or not prefix.startswith("gs://"):
        findings.append("allowed_uri_prefix must start with gs://")

    sv = spec.get("schema_validation", {})
    if not sv.get("strict_json_schema"):
        findings.append("strict_json_schema must be enabled")
    if not sv.get("deterministic_post_check"):
        findings.append("deterministic_post_check must be enabled")
    retries = sv.get("max_repair_retries", -1)
    if not isinstance(retries, int) or retries < 1 or retries > 3:
        findings.append("max_repair_retries must be bounded between 1 and 3")
    if sv.get("on_exhausted") != "escalate_to_human":
        findings.append("on_exhausted must escalate_to_human")

    modalities = spec.get("modalities", [])
    seen: set[str] = set()
    for mod in modalities:
        kind = mod.get("kind", "")
        seen.add(kind)
        if mod.get("max_size_mb", 0) <= 0:
            findings.append(f"modality {kind} must declare a positive max_size_mb")
        expected_prov = REQUIRED_PROVENANCE.get(kind)
        if expected_prov and mod.get("provenance_field") != expected_prov:
            findings.append(f"modality {kind} must use provenance_field {expected_prov!r}")
        if kind == "video":
            fps = mod.get("sampling_fps", 0)
            if not isinstance(fps, (int, float)) or fps <= 0 or fps > 5:
                findings.append("video sampling_fps must be bounded between 0 and 5")
        elif kind == "audio":
            mins = mod.get("max_chunk_minutes", 0)
            if not isinstance(mins, (int, float)) or mins <= 0 or mins > 30:
                findings.append("audio max_chunk_minutes must be bounded between 1 and 30")
        elif kind == "pdf":
            pages = mod.get("max_pages_per_chunk", 0)
            if not isinstance(pages, int) or pages <= 0 or pages > 50:
                findings.append("pdf max_pages_per_chunk must be bounded between 1 and 50")
        elif kind == "image":
            imgs = mod.get("max_images_per_call", 0)
            if not isinstance(imgs, int) or imgs <= 0 or imgs > 16:
                findings.append("image max_images_per_call must be bounded between 1 and 16")

    missing_kinds = set(REQUIRED_PROVENANCE) - seen
    if missing_kinds:
        findings.append(f"missing modality specs: {sorted(missing_kinds)}")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "modalities": len(modalities),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_pipeline(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
