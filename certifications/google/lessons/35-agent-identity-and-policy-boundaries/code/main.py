"""Validate an agent identity, PAB, and VPC Service Controls security manifest.

Companion validator for
certifications/google/lessons/35-agent-identity-and-policy-boundaries/docs/en.md.
Checks dedicated Agent Identity, banned primitive IAM roles, caller-agent
permission intersection, Principal Access Boundary, and VPC-SC perimeters.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "identity-boundary-policy.json"
BANNED_ROLES = {"roles/owner", "roles/editor", "*"}
REQUIRED_VPC_SERVICES = {"bigquery.googleapis.com", "storage.googleapis.com", "aiplatform.googleapis.com"}


def validate_security(policy: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if not policy.get("agent_identity"):
        findings.append("dedicated agent_identity is required")

    roles = policy.get("iam_roles", [])
    if not roles:
        findings.append("iam_roles must list explicit least-privilege roles")
    for role in roles:
        if role in BANNED_ROLES or "*" in str(role):
            findings.append(f"banned overly broad IAM role: {role!r}")

    caller = policy.get("caller_authorization", {})
    if caller.get("mode") != "intersection_of_caller_and_agent":
        findings.append("caller_authorization.mode must be intersection_of_caller_and_agent")
    if not caller.get("propagate_user_oauth"):
        findings.append("propagate_user_oauth must be true to prevent confused-deputy access")

    pab = policy.get("pab_policy", {})
    if not pab.get("enforced") or not pab.get("policy_id") or not pab.get("allowed_projects"):
        findings.append("pab_policy must be enforced with policy_id and allowed_projects")

    vpc = policy.get("vpc_service_controls", {})
    if not vpc.get("enforced") or not vpc.get("perimeter_name"):
        findings.append("vpc_service_controls must be enforced with a perimeter_name")
    restricted = set(vpc.get("restricted_services", []))
    if not REQUIRED_VPC_SERVICES.issubset(restricted):
        findings.append("vpc_service_controls must restrict BigQuery, Cloud Storage, and AI Platform APIs")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_security(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
