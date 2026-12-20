"""Validate Google Cloud generative AI product-tier selections against scenario constraints.

Lesson: certifications/google/lessons/30-google-cloud-product-selection/docs/en.md
Sources: Google Cloud Generative AI Leader Exam Guide (checked 2026-12-11);
         Vertex AI name changes (docs.cloud.google.com, checked 2026-12-11).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ARTIFACT_PATH = Path(__file__).resolve().parent.parent / "outputs" / "product-selection-plan.json"

VALID_PRODUCTS = {
    "workspace-gemini",
    "notebooklm",
    "gemini-enterprise",
    "pretrained-api",
    "agent-platform",
}


def expected_product(scenario: dict[str, Any]) -> str:
    use_pattern = scenario.get("usePattern")
    customization = scenario.get("customization")
    if scenario.get("requiresProductionApi"):
        if use_pattern == "structured-domain-extraction" and customization in {"none", "low"}:
            return "pretrained-api"
        return "agent-platform"
    if use_pattern == "office-productivity":
        return "workspace-gemini"
    if use_pattern == "source-research":
        return "notebooklm"
    if use_pattern == "enterprise-search-agents" and customization in {"none", "low"}:
        return "gemini-enterprise"
    if use_pattern == "structured-domain-extraction" and customization in {"none", "low"}:
        return "pretrained-api"
    return "agent-platform"


def validate_plan(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    scenarios = record.get("scenarios")
    if not isinstance(scenarios, list) or not scenarios:
        return ["scenarios must be a non-empty list"]
    for idx, scenario in enumerate(scenarios):
        sid = scenario.get("id", f"scenario-{idx}")
        selected = scenario.get("selectedProduct")
        if selected not in VALID_PRODUCTS:
            errors.append(f"{sid}: unknown selectedProduct {selected!r}")
            continue
        expected = expected_product(scenario)
        if selected != expected:
            errors.append(f"{sid}: selected {selected!r} but constraints require {expected!r}")
        if scenario.get("engineeringCapacity") == "none" and selected == "agent-platform":
            errors.append(f"{sid}: agent-platform requires engineering capacity")
        if scenario.get("requiresProductionApi") and selected in {"workspace-gemini", "notebooklm"}:
            errors.append(f"{sid}: {selected} cannot serve a custom production API")
        if not str(scenario.get("rationale", "")).strip():
            errors.append(f"{sid}: rationale is required")
    return errors


def summarize(record: dict[str, Any]) -> dict[str, str]:
    return {s["id"]: s["selectedProduct"] for s in record.get("scenarios", [])}


def main() -> int:
    record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))
    errors = validate_plan(record)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1
    print(json.dumps(summarize(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
