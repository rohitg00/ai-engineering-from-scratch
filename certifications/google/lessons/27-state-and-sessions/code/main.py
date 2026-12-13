"""Validate a multi-tier session and memory architecture policy.

Companion validator for certifications/google/lessons/27-state-and-sessions/docs/en.md.
Checks tenant isolation, compaction rules, PII promotion scrubbing, and
per-tier TTLs across Sessions, Memory Bank, Memorystore, and Firestore.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "session-memory-policy.json"
ALLOWED_SERVICES = {
    "Agent Platform Sessions",
    "Memory Bank",
    "Memorystore for Redis",
    "Firestore",
}


def validate_policy(policy: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    isolation = policy.get("tenant_isolation", {})
    if isolation.get("source") != "verified_auth_claims":
        findings.append("tenant_isolation.source must be verified_auth_claims")
    req_keys = set(isolation.get("required_scope_keys", []))
    if not {"tenant_id", "user_id"}.issubset(req_keys):
        findings.append("required_scope_keys must include tenant_id and user_id")

    compaction = policy.get("compaction", {})
    trigger = compaction.get("trigger_tokens", 0)
    if not isinstance(trigger, int) or trigger < 2000 or trigger > 64000:
        findings.append("compaction.trigger_tokens must be between 2000 and 64000")
    if not compaction.get("preserve_structured_facts"):
        findings.append("compaction must preserve structured facts")
    if not compaction.get("drop_raw_tool_blobs"):
        findings.append("compaction must drop raw tool blobs from turn history")

    pii = policy.get("pii_controls", {})
    if not pii.get("scrub_pii_before_memory_promotion"):
        findings.append("scrub_pii_before_memory_promotion must be enabled")
    if not pii.get("blocked_memory_fields"):
        findings.append("blocked_memory_fields must list sensitive fields to strip")

    tiers = policy.get("tiers", [])
    if not tiers:
        findings.append("tiers must declare at least one state tier")
    for tier in tiers:
        name = tier.get("name", "<unknown>")
        service = tier.get("service")
        if service not in ALLOWED_SERVICES:
            findings.append(f"tier {name} uses unapproved service {service!r}")
        ttl = tier.get("ttl_hours", 0)
        if not isinstance(ttl, int) or ttl <= 0:
            findings.append(f"tier {name} must set a positive ttl_hours")
        scope_keys = set(tier.get("scope_keys", []))
        if "tenant_id" not in scope_keys:
            findings.append(f"tier {name} must include tenant_id in scope_keys")
        if service in {"Agent Platform Sessions", "Memory Bank"} and "user_id" not in scope_keys:
            findings.append(f"tier {name} ({service}) must include user_id in scope_keys")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "tiers": len(tiers),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_policy(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
