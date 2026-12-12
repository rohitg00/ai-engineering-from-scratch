"""Validate an OpenTelemetry tracing and CI regression-testing policy.

Companion validator for
certifications/google/lessons/33-regression-testing-and-trace-debugging/docs/en.md.
Checks OpenTelemetry trace propagation across ADK/MCP/A2A, telemetry PII
redaction, fault-layer tagging, and blocking Cloud Build regression gates.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "trace-regression-policy.json"
REQUIRED_HOPS = {"ADK", "Agent Search", "MCP", "A2A"}
REQUIRED_LAYERS = {"retrieval", "model", "tool", "infrastructure"}


def validate_policy(policy: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    tr = policy.get("tracing", {})
    if tr.get("standard") != "OpenTelemetry" or tr.get("backend") != "Cloud Trace":
        findings.append("tracing must export OpenTelemetry spans to Cloud Trace")
    hops = set(tr.get("propagate_traceparent_across", []))
    if not REQUIRED_HOPS.issubset(hops):
        findings.append(f"traceparent must propagate across {sorted(REQUIRED_HOPS)}")
    if not {"token_count", "latency_ms", "tool_name", "error_code"}.issubset(
        set(tr.get("required_span_attributes", []))
    ):
        findings.append("required_span_attributes missing core telemetry fields")

    priv = policy.get("telemetry_privacy", {})
    if not priv.get("redact_pii_before_export"):
        findings.append("redact_pii_before_export must be true")
    if not priv.get("strip_auth_headers"):
        findings.append("strip_auth_headers must be true")

    inc = policy.get("incident_loop", {})
    if not inc.get("anonymize_before_saving_case"):
        findings.append("production incident cases must be anonymized before saving")
    if not REQUIRED_LAYERS.issubset(set(inc.get("fault_layers", []))):
        findings.append("fault_layers must cover retrieval, model, tool, and infrastructure")

    ci = policy.get("ci_gate", {})
    if not ci.get("block_merge_on_regression"):
        findings.append("ci_gate.block_merge_on_regression must be true")
    if not ci.get("run_unit_and_trajectory_evals"):
        findings.append("ci_gate must run both unit and trajectory evals")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_policy(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
