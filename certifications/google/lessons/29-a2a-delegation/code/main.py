"""Validate an Agent2Agent (A2A) delegation contract and Agent Cards.

Companion validator for certifications/google/lessons/29-a2a-delegation/docs/en.md.
Checks Agent Registry discovery, A2A task lifecycle coverage, OAuth2 auth
schemes, Agent Card URLs, and delegation depth bounds.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "a2a-delegation-contract.json"
REQUIRED_STATES = {"submitted", "working", "input-required", "completed", "failed"}


def validate_contract(contract: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if not contract.get("agent_registry_enabled"):
        findings.append("agent_registry_enabled must be true for governed peer discovery")

    depth = contract.get("max_delegation_depth", 0)
    if not isinstance(depth, int) or depth < 1 or depth > 3:
        findings.append("max_delegation_depth must be bounded between 1 and 3")

    states = set(contract.get("handled_task_states", []))
    missing_states = REQUIRED_STATES - states
    if missing_states:
        findings.append(f"missing handled A2A task states: {sorted(missing_states)}")

    peers = contract.get("remote_agents", [])
    if not peers:
        findings.append("remote_agents must declare at least one A2A peer")
    for peer in peers:
        name = peer.get("name", "<unknown>")
        if not peer.get("registry_id"):
            findings.append(f"peer {name} missing Agent Registry registry_id")
        card_url = peer.get("agent_card_url", "")
        if not isinstance(card_url, str) or not card_url.startswith("https://"):
            findings.append(f"peer {name} agent_card_url must use https://")
        if peer.get("auth_scheme") != "oauth2":
            findings.append(f"peer {name} must use oauth2 auth_scheme")
        if not peer.get("required_scopes"):
            findings.append(f"peer {name} must declare scoped OAuth required_scopes")
        if not peer.get("skills"):
            findings.append(f"peer {name} Agent Card must advertise at least one skill")
        timeout = peer.get("max_task_timeout_sec", 0)
        if not isinstance(timeout, int) or timeout <= 0 or timeout > 600:
            findings.append(f"peer {name} max_task_timeout_sec must be between 1 and 600")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "remote_agents": len(peers),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_contract(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
