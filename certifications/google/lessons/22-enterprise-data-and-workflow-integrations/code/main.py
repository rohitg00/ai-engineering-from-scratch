"""Validate an enterprise data integration manifest for Google Cloud agents.

Companion validator for certifications/google/lessons/22-enterprise-data-and-workflow-integrations/docs/en.md.
Checks query-time ACL enforcement, Agent Registry registration, freshness SLAs,
parameterized analytical queries, and provenance requirements.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "data-integration-manifest.json"
REQUIRED_PROVENANCE = {"source_uri", "updated_at", "acl_scope"}
RETRIEVAL_SERVICES = {"Agent Search", "Agent Retrieval", "Vector Search", "RAG Engine"}
ALLOWED_SERVICES = RETRIEVAL_SERVICES | {"BigQuery", "Cloud SQL", "Firestore", "Cloud Storage"}


def validate_manifest(manifest: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    provenance = set(manifest.get("require_provenance_fields", []))
    if not REQUIRED_PROVENANCE.issubset(provenance):
        findings.append("missing required provenance fields: source_uri, updated_at, acl_scope")

    connectors = manifest.get("connectors", [])
    if not connectors:
        findings.append("manifest must declare at least one connector")
        return {"status": "blocked", "score": 0, "findings": findings}

    for conn in connectors:
        cid = conn.get("id", "<unknown>")
        service = conn.get("service", "")
        if service not in ALLOWED_SERVICES:
            findings.append(f"connector {cid} must specify an approved service")
        if not conn.get("registry_entry"):
            findings.append(f"connector {cid} missing Agent Registry entry")
        if not conn.get("query_time_acl"):
            findings.append(f"connector {cid} must enforce query_time_acl")
        freshness = conn.get("freshness_sla_hours", 0)
        if not isinstance(freshness, (int, float)) or freshness <= 0 or freshness > 168:
            findings.append(f"connector {cid} freshness_sla_hours must be between 1 and 168")
        if service in RETRIEVAL_SERVICES and not conn.get("rerank_enabled"):
            findings.append(f"retrieval connector {cid} should enable rerank_enabled")
        if service in {"BigQuery", "Cloud SQL"}:
            if not conn.get("parameterized_only"):
                findings.append(f"SQL connector {cid} must enforce parameterized_only")
            if service == "BigQuery":
                limit = conn.get("max_bytes_billed_gb", 0)
                if not isinstance(limit, (int, float)) or limit <= 0 or limit > 50:
                    findings.append(f"BigQuery connector {cid} must cap max_bytes_billed_gb between 1 and 50")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "ready" if not findings else "blocked",
        "score": score,
        "connector_count": len(connectors),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_manifest(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
