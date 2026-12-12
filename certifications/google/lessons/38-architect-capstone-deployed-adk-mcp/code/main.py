"""Validate the Professional Agentic Architect end-to-end capstone bundle.

Companion validator for
certifications/google/lessons/38-architect-capstone-deployed-adk-mcp/docs/en.md.
Audits cross-domain readiness across data grounding, skills, ADK/MCP/A2A,
evaluation/deployment, and security/governance before production go-live.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "capstone-release-bundle.json"


def validate_capstone(bundle: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []

    d1 = bundle.get("domain_1_data_and_low_code", {})
    if not d1.get("query_time_acl"):
        findings.append("Domain 1: query_time_acl must be enabled on enterprise grounding")
    if d1.get("multimodal_transport") != "gcs_uri":
        findings.append("Domain 1: multimodal_transport must use gcs_uri")
    if not d1.get("agent_registry_registered"):
        findings.append("Domain 1: agent and connectors must be registered in Agent Registry")

    d2 = bundle.get("domain_2_coding_and_skills", {})
    if not d2.get("skill_registry_pinned") or not d2.get("blocking_pre_tool_hook"):
        findings.append("Domain 2: Skill Registry versions must be pinned with blocking pre-tool hooks")
    if not isinstance(d2.get("ci_sandbox"), str) or not d2["ci_sandbox"].strip():
        findings.append("Domain 2: ci_sandbox must specify an isolated build/test sandbox")

    d3 = bundle.get("domain_3_adk_mcp_a2a", {})
    for key in (
        "tiered_model_routing",
        "before_tool_callback",
        "tenant_and_user_memory_scope",
        "mcp_strict_schema_and_idempotency",
        "a2a_handles_input_required",
    ):
        if not d3.get(key):
            findings.append(f"Domain 3: missing required invariant {key}")

    d4 = bundle.get("domain_4_eval_and_deploy", {})
    if d4.get("agent_runtime") != "Agent Runtime" or d4.get("mcp_runtime") != "Cloud Run":
        findings.append("Domain 4: capstone deploys ADK on Agent Runtime and MCP on Cloud Run")
    if d4.get("mcp_allow_unauthenticated") is not False:
        findings.append("Domain 4: Cloud Run MCP server must not allow unauthenticated traffic")
    if not d4.get("cloud_trace_propagated") or not d4.get("canary_auto_rollback"):
        findings.append("Domain 4: Cloud Trace propagation and canary auto-rollback are required")
    if not d4.get("context_caching_enabled"):
        findings.append("Domain 4: context_caching_enabled must be true")
    safety = d4.get("safety_invariant_pass_rate", 0.0)
    if not isinstance(safety, (int, float)) or isinstance(safety, bool) or safety != 1.0:
        findings.append("Domain 4: safety_invariant_pass_rate must be 1.0")
    traj = d4.get("trajectory_pass_rate", 0.0)
    if not isinstance(traj, (int, float)) or isinstance(traj, bool) or traj < 0.95 or traj > 1.0:
        findings.append("Domain 4: trajectory_pass_rate must be between 0.95 and 1.0")

    d5 = bundle.get("domain_5_security_and_governance", {})
    for key in (
        "dedicated_agent_identity",
        "pab_enforced",
        "vpc_sc_enforced",
        "model_armor_ingress_and_retrieval",
        "dlp_and_cmek_enabled",
        "hitl_payload_hash_bound",
        "audit_logs_retention_locked",
    ):
        if not d5.get(key):
            findings.append(f"Domain 5: missing required security/governance control {key}")
    ks = d5.get("kill_switch_seconds", 999)
    if not isinstance(ks, int) or ks <= 0 or ks > 60:
        findings.append("Domain 5: kill_switch_seconds must be <= 60 seconds")

    score = max(0, 100 - 10 * len(findings))
    return {
        "status": "go-live-approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_capstone(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
