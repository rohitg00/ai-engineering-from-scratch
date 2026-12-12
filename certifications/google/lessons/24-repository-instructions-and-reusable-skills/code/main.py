"""Validate an Antigravity and Agents CLI customization bundle.

Companion validator for certifications/google/lessons/24-repository-instructions-and-reusable-skills/docs/en.md.
Checks concise always-on rules, on-demand pinned Skill Registry entries,
blocking security hooks, and Agents CLI human/agent mode configuration.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "customization-bundle.json"
SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+$")


def validate_bundle(bundle: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    rules = bundle.get("rules", {})
    if rules.get("always_on") is not True:
        findings.append("rules.always_on must be true so core repository guardrails always load")
    max_lines = rules.get("max_lines", 0)
    if not isinstance(max_lines, int) or max_lines <= 0 or max_lines > 250:
        findings.append("always-on rules.max_lines must be kept concise (1 to 250 lines)")

    skills = bundle.get("skills", [])
    if not skills:
        findings.append("bundle must declare at least one reusable skill")
    for skill in skills:
        sname = skill.get("name", "<unknown>")
        if skill.get("load_mode") != "on-demand":
            findings.append(f"skill {sname} should use load_mode='on-demand' to prevent context bloat")
        if skill.get("registry") != "Skill Registry":
            findings.append(f"skill {sname} must be governed through Skill Registry")
        if not SEMVER_RE.fullmatch(str(skill.get("version", ""))):
            findings.append(f"skill {sname} must pin a semantic version (x.y.z)")

    hooks = bundle.get("hooks", [])
    blocking_pre = any(h.get("event") == "pre-tool" and h.get("blocking") for h in hooks)
    if not blocking_pre:
        findings.append("bundle requires at least one blocking pre-tool security hook")

    cli = bundle.get("agents_cli", {})
    if cli.get("interactive_mode") != "human":
        findings.append("agents_cli.interactive_mode must be 'human'")
    if cli.get("automation_mode") != "agent":
        findings.append("agents_cli.automation_mode must be 'agent'")
    if not cli.get("structured_json_in_agent_mode"):
        findings.append("agents_cli must emit structured JSON in agent mode")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "ready" if not findings else "blocked",
        "score": score,
        "skill_count": len(skills),
        "hook_count": len(hooks),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_bundle(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
