"""Validate an enterprise agent governance, HITL, audit, and kill-switch policy.

Companion validator for
certifications/google/lessons/37-human-approval-auditability-and-governance/docs/en.md.
Checks Agent Registry ownership, payload-bound HITL approvals, immutable
Cloud Audit Logs, and sub-minute emergency kill-switch readiness.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "governance-audit-policy.json"
REQUIRED_AUDIT_FIELDS = {"trace_id", "caller_id", "agent_identity", "tool_name", "payload_hash", "approver_id"}


def validate_governance(policy: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    reg = policy.get("registry_governance", {})
    if not reg.get("registered_in_agent_registry") or not reg.get("owner_team"):
        findings.append("agent must be registered in Agent Registry with an owner_team")

    hitl = policy.get("hitl_approvals", {})
    if not hitl.get("required_for_irreversible_actions"):
        findings.append("hitl_approvals.required_for_irreversible_actions must be true")
    if not hitl.get("payload_hash_bound"):
        findings.append("hitl_approvals.payload_hash_bound must be true")
    ttl = hitl.get("approval_ttl_minutes", 0)
    if not isinstance(ttl, int) or ttl < 1 or ttl > 60:
        findings.append("hitl_approvals.approval_ttl_minutes must be bounded between 1 and 60")
    if not hitl.get("high_impact_actions"):
        findings.append("hitl_approvals.high_impact_actions must enumerate gated tools")

    logs = policy.get("audit_logs", {})
    if not logs.get("admin_activity_enabled") or not logs.get("data_access_enabled"):
        findings.append("both admin_activity_enabled and data_access_enabled must be true")
    if not logs.get("retention_lock_enabled") or logs.get("retention_days", 0) < 90:
        findings.append("audit_logs must enable retention_lock_enabled with >= 90 retention_days")
    if not REQUIRED_AUDIT_FIELDS.issubset(set(logs.get("required_fields", []))):
        findings.append("audit_logs.required_fields missing core traceability attributes")

    ks = policy.get("kill_switch", {})
    if not ks.get("enabled") or not ks.get("mechanism"):
        findings.append("kill_switch must be enabled with a defined mechanism")
    secs = ks.get("max_activation_seconds", 999)
    if not isinstance(secs, int) or secs <= 0 or secs > 60:
        findings.append("kill_switch.max_activation_seconds must be <= 60 seconds")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_governance(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
