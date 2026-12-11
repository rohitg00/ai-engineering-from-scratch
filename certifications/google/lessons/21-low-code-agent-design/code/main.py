"""Validate a low-code state-based agent flow specification.

Companion validator for certifications/google/lessons/21-low-code-agent-design/docs/en.md.
Checks page reachability, deterministic transition targets, bounded retry event handlers,
and verification guards before fulfillment pages.
"""

from __future__ import annotations

import json
import re
from collections import deque
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "low-code-flow-spec.json"
VERIFIED_TRUE_RE = re.compile(r"\border_verified\s*==\s*true\b")


def reachable_pages(entry: str, pages_by_name: dict[str, dict[str, Any]]) -> set[str]:
    visited: set[str] = set()
    queue: deque[str] = deque([entry])
    while queue:
        current = queue.popleft()
        if current in visited or current not in pages_by_name:
            continue
        visited.add(current)
        page = pages_by_name[current]
        for route in page.get("routes", []):
            target = route.get("target")
            if target and target not in visited:
                queue.append(target)
        for handler in page.get("event_handlers", {}).values():
            target = handler.get("fallback_target")
            if target and target not in visited:
                queue.append(target)
    return visited


def validate_flow(spec: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    pages = spec.get("pages", [])
    pages_by_name = {p["name"]: p for p in pages if isinstance(p, dict) and "name" in p}
    entry = spec.get("entry_page", "")
    terminals = set(spec.get("terminal_pages", []))

    if entry not in pages_by_name:
        findings.append(f"entry_page {entry!r} does not exist")

    if not spec.get("system_instruction", "").strip():
        findings.append("missing system_instruction")

    template = spec.get("prompt_template", {})
    if template.get("examples_count", 0) < 2:
        findings.append("few-shot prompt_template should include at least 2 examples")

    for name, page in pages_by_name.items():
        is_terminal = name in terminals
        routes = page.get("routes", [])
        handlers = page.get("event_handlers", {})
        if not is_terminal and not routes:
            findings.append(f"non-terminal page {name} has no transition routes")
        if not is_terminal and not handlers:
            findings.append(f"non-terminal page {name} has no event_handlers")
        if not is_terminal and "no-match" in handlers and "no-input" not in handlers:
            findings.append(f"input page {name} must define a no-input silence fallback handler")
        for route in routes:
            target = route.get("target")
            if target not in pages_by_name:
                findings.append(f"page {name} routes to unknown target {target!r}")
            if target == "IssueLabel" and not VERIFIED_TRUE_RE.search(route.get("condition", "")):
                findings.append(f"route from {name} to IssueLabel must require order_verified == true")
        for event_name, handler in handlers.items():
            retries = handler.get("max_retries", 0)
            fallback = handler.get("fallback_target")
            if not isinstance(retries, int) or retries < 1 or retries > 3:
                findings.append(f"page {name} handler {event_name} must cap max_retries between 1 and 3")
            if fallback not in pages_by_name:
                findings.append(f"page {name} handler {event_name} targets unknown fallback {fallback!r}")
            if fallback == "IssueLabel":
                findings.append(f"page {name} handler {event_name} cannot fall back directly to IssueLabel")

    if entry in pages_by_name:
        reached = reachable_pages(entry, pages_by_name)
        unreachable = sorted(set(pages_by_name) - reached)
        if unreachable:
            findings.append(f"unreachable pages: {', '.join(unreachable)}")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "ready" if not findings else "blocked",
        "score": score,
        "page_count": len(pages_by_name),
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_flow(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
