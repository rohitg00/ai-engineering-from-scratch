"""Validate a coding-agent sandbox and verification policy on Google Cloud.

Companion validator for certifications/google/lessons/23-coding-agents-on-google-cloud/docs/en.md.
Checks sandbox isolation, egress restrictions, credential absence, MCP scoping,
and mandatory verification gates before merging agent patches.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "coding-sandbox-policy.json"
APPROVED_SANDBOXES = {"GKE", "Cloud Workstations", "Antigravity"}


def validate_policy(policy: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    sandbox = policy.get("sandbox", {})
    if sandbox.get("runtime") not in APPROVED_SANDBOXES:
        findings.append("sandbox.runtime must be GKE, Cloud Workstations, or Antigravity")
    if not sandbox.get("ephemeral"):
        findings.append("sandbox must be ephemeral to prevent cross-job contamination")
    if sandbox.get("allow_internet_egress"):
        findings.append("sandbox must block unrestricted internet egress")
    if not sandbox.get("egress_allowlist"):
        findings.append("sandbox must declare an explicit egress_allowlist")
    if sandbox.get("mount_prod_credentials"):
        findings.append("sandbox must never mount production credentials")

    mcp_servers = policy.get("mcp_servers", [])
    if not mcp_servers:
        findings.append("policy must list scoped mcp_servers")
    for server in mcp_servers:
        if server.get("mode") not in {"read-only", "scoped-write"}:
            findings.append(f"mcp server {server.get('name')} has unsafe mode {server.get('mode')!r}")

    if not policy.get("allowed_write_paths"):
        findings.append("policy must restrict allowed_write_paths")

    gates = policy.get("verification_gates", {})
    for gate in ("require_repro_test", "require_unit_tests", "require_sast_clean", "require_human_pr_approval"):
        if not gates.get(gate):
            findings.append(f"verification_gates.{gate} must be true")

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
