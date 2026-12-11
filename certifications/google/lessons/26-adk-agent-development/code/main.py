"""Validate an ADK custom agent blueprint and model-routing plan.

Companion validator for certifications/google/lessons/26-adk-agent-development/docs/en.md.
Checks model-tier routing, deterministic ADK callbacks, bounded loop iterations,
and latency budgets.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "adk-agent-blueprint.json"
VALID_CLASSES = {"LLM", "SLM", "OSS"}
VALID_HOSTING = {"SaaS", "self-hosted"}


def validate_blueprint(blueprint: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if blueprint.get("framework") != "ADK":
        findings.append("framework must be ADK")

    routes = blueprint.get("model_routing", [])
    if not routes:
        findings.append("model_routing must declare at least one stage")
    classes_used: set[str] = set()
    for route in routes:
        stage = route.get("stage", "<unknown>")
        mclass = route.get("model_class")
        hosting = route.get("hosting")
        if mclass not in VALID_CLASSES:
            findings.append(f"stage {stage} has invalid model_class {mclass!r}")
        else:
            classes_used.add(mclass)
        if hosting not in VALID_HOSTING:
            findings.append(f"stage {stage} has invalid hosting {hosting!r}")
        latency = route.get("max_latency_ms", 0)
        if not isinstance(latency, int) or latency <= 0:
            findings.append(f"stage {stage} must set a positive max_latency_ms budget")

    if len(routes) >= 2 and classes_used == {"LLM"}:
        findings.append("avoid routing every stage to a frontier LLM; use SLM/Flash for bounded triage")

    callbacks = blueprint.get("callbacks", {})
    for hook in ("before_model_callback", "before_tool_callback", "after_tool_callback"):
        if not callbacks.get(hook):
            findings.append(f"missing required ADK callback: {hook}")

    loop = blueprint.get("loop_controls", {})
    max_iter = loop.get("max_iterations", 0)
    if not isinstance(max_iter, int) or max_iter < 1 or max_iter > 10:
        findings.append("loop_controls.max_iterations must be bounded between 1 and 10")
    if not loop.get("deterministic_exit_key"):
        findings.append("loop_controls must declare deterministic_exit_key")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "ready" if not findings else "blocked",
        "score": score,
        "stages": len(routes),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_blueprint(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
