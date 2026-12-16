"""Validate a Google Cloud multi-agent orchestration plan.

Companion validator for certifications/google/lessons/20-agent-patterns-and-orchestration/docs/en.md.
Checks acyclic dependencies, bounded turn budgets, least-privilege identities,
partial-state propagation, and isolated independent review.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "orchestration-plan.json"
REQUIRED_STATES = {"complete", "partial", "blocked"}


def has_cycle(nodes_by_id: dict[str, dict[str, Any]]) -> bool:
    visiting: set[str] = set()
    visited: set[str] = set()

    def visit(node_id: str) -> bool:
        if node_id in visited:
            return False
        if node_id in visiting:
            return True
        visiting.add(node_id)
        for dep in nodes_by_id.get(node_id, {}).get("depends_on", []):
            if dep in nodes_by_id and visit(dep):
                return True
        visiting.remove(node_id)
        visited.add(node_id)
        return False

    return any(visit(nid) for nid in nodes_by_id)


def validate_plan(plan: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    states = set(plan.get("result_states", []))
    if not REQUIRED_STATES.issubset(states):
        findings.append("missing required result states: complete, partial, blocked")

    merge = plan.get("merge_policy", {})
    if not merge.get("preserve_conflicts"):
        findings.append("merge_policy must preserve conflicting specialist findings")
    if not merge.get("propagate_partial_as_partial"):
        findings.append("merge_policy must propagate partial results instead of upgrading to complete")

    nodes = plan.get("nodes", [])
    if not nodes:
        findings.append("plan must declare at least one node")
        return {"status": "blocked", "score": 0, "findings": findings}

    nodes_by_id = {n["id"]: n for n in nodes if isinstance(n, dict) and "id" in n}
    total_node_turns = 0
    identities: set[str] = set()
    has_isolated_reviewer = False

    for node in nodes:
        nid = node.get("id", "<unknown>")
        turns = node.get("max_turns", 0)
        if not isinstance(turns, int) or turns <= 0:
            findings.append(f"node {nid} must set a positive max_turns budget")
        else:
            total_node_turns += turns
        if not node.get("allowed_tools"):
            findings.append(f"node {nid} must declare explicit allowed_tools")
        identity = node.get("agent_identity", "")
        if not identity:
            findings.append(f"node {nid} missing agent_identity")
        else:
            identities.add(identity)
        for dep in node.get("depends_on", []):
            if dep not in nodes_by_id:
                findings.append(f"node {nid} depends on unknown node {dep}")
        if node.get("role") == "reviewer" and node.get("isolated_context"):
            has_isolated_reviewer = True

    if has_cycle(nodes_by_id):
        findings.append("dependency graph contains a cycle")

    max_total = plan.get("max_total_turns", 0)
    if total_node_turns > max_total:
        findings.append(f"sum of node turn budgets ({total_node_turns}) exceeds max_total_turns ({max_total})")

    if len(identities) < len(nodes):
        findings.append("nodes must use distinct least-privilege agent_identity principals")

    if not has_isolated_reviewer:
        findings.append("plan requires an independent reviewer with isolated_context=true")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "ready" if not findings else "blocked",
        "score": score,
        "node_count": len(nodes),
        "total_turn_budget": total_node_turns,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return validate_plan(data)


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
