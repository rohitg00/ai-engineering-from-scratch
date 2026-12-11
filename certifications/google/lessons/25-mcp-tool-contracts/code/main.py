"""Validate an MCP server tool catalog for Google Cloud agents.

Companion validator for certifications/google/lessons/25-mcp-tool-contracts/docs/en.md.
Checks strict JSON schemas, progressive discovery caps, typed error taxonomy,
OAuth 2.0 scopes, and idempotency keys on mutating tools.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "mcp-tool-catalog.json"
REQUIRED_ERRORS = {"validation_error", "permission_denied", "rate_limited", "upstream_timeout"}


def validate_catalog(catalog: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if not catalog.get("registry_entry"):
        findings.append("catalog missing Agent Registry entry")
    if catalog.get("auth_protocol") != "OAuth 2.0":
        findings.append("auth_protocol must be OAuth 2.0")

    errors = set(catalog.get("error_taxonomy", []))
    if not REQUIRED_ERRORS.issubset(errors):
        findings.append("error_taxonomy missing required structured error codes")

    tools = catalog.get("tools", [])
    max_tools = catalog.get("max_tools_exposed", 0)
    if not tools:
        findings.append("catalog must declare at least one tool")
    if len(tools) > max_tools or max_tools > 20:
        findings.append("exposed tool count must stay bounded (<= max_tools_exposed <= 20)")

    for tool in tools:
        tname = tool.get("name", "<unknown>")
        if not tool.get("oauth_scope"):
            findings.append(f"tool {tname} missing least-privilege oauth_scope")
        schema = tool.get("input_schema", {})
        if schema.get("additionalProperties") is not False:
            findings.append(f"tool {tname} input_schema must set additionalProperties=false")
        required = set(schema.get("required", []))
        if not required:
            findings.append(f"tool {tname} input_schema must declare required fields")
        props = schema.get("properties", {})
        if not isinstance(props, dict) or not required.issubset(props.keys()):
            missing_props = sorted(required - set(props.keys() if isinstance(props, dict) else []))
            findings.append(f"tool {tname} required fields missing from properties: {', '.join(missing_props)}")
        if not tool.get("read_only", False):
            if "idempotency_key" not in required:
                findings.append(f"mutating tool {tname} must require idempotency_key")
            if not tool.get("requires_human_approval"):
                findings.append(f"mutating tool {tname} should declare requires_human_approval=true")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "ready" if not findings else "blocked",
        "score": score,
        "tool_count": len(tools),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_catalog(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
