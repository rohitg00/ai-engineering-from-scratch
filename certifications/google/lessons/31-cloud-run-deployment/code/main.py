"""Validate a Cloud Run service specification for agents and MCP servers.

Companion validator for
certifications/google/lessons/31-cloud-run-deployment/docs/en.md.
Checks IAM authentication, min/max scaling bounds, Secret Manager hygiene,
Direct VPC egress, and canary revision traffic splitting.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "cloud-run-service-spec.json"


def validate_service(spec: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if spec.get("runtime") != "Cloud Run":
        findings.append("runtime must be Cloud Run")

    auth = spec.get("auth", {})
    if auth.get("allow_unauthenticated"):
        findings.append("allow_unauthenticated must be false for internal MCP/agent services")
    if not auth.get("service_account"):
        findings.append("dedicated service_account is required")
    if not auth.get("allowed_invokers"):
        findings.append("allowed_invokers must restrict who can invoke the Cloud Run service")

    scaling = spec.get("scaling", {})
    min_i = scaling.get("min_instances", 0)
    max_i = scaling.get("max_instances", 0)
    if spec.get("latency_tier") == "interactive" and min_i < 1:
        findings.append("interactive services must set min_instances >= 1 to avoid cold starts")
    if max_i <= 0 or max_i < min_i:
        findings.append("max_instances must be positive and >= min_instances")
    conc = scaling.get("concurrency", 0)
    if not isinstance(conc, int) or conc < 1 or conc > 40:
        findings.append("concurrency for streaming agent/MCP containers must be between 1 and 40")

    net = spec.get("network", {})
    if net.get("ingress") == "all":
        findings.append("internal MCP service ingress should not be open to all public traffic")
    if not net.get("vpc_egress"):
        findings.append("vpc_egress must be configured for private backend access")

    secrets = spec.get("secrets", {})
    if secrets.get("plaintext_secret_env_vars"):
        findings.append("plaintext_secret_env_vars must be empty; use Secret Manager")
    if not secrets.get("secret_manager_mounts"):
        findings.append("secret_manager_mounts must bind runtime credentials from Secret Manager")

    splits = spec.get("traffic_split", [])
    total = sum(s.get("percent", 0) for s in splits)
    if total != 100:
        findings.append(f"traffic_split percentages must sum to 100, got {total}")
    distinct_revs = {s.get("revision") for s in splits if s.get("revision")}
    if len(distinct_revs) < 2 or any(s.get("percent", 0) <= 0 for s in splits):
        findings.append("canary rollout must split positive traffic across at least two distinct revisions")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_service(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
