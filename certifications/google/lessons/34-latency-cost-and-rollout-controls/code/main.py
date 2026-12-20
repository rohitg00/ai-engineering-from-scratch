"""Validate a latency, cost, context-caching, and canary rollout policy.

Companion validator for
certifications/google/lessons/34-latency-cost-and-rollout-controls/docs/en.md.
Checks context caching for large static prefixes, bounded request budgets,
Cloud Monitoring SLOs, tenant cost attribution, and automated rollback.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "cost-rollout-policy.json"


def validate_policy(policy: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    cache = policy.get("context_caching", {})
    prefix_tokens = cache.get("static_prefix_tokens", 0)
    cache_enabled = cache.get("enabled") is True
    if prefix_tokens >= 10000 and not cache_enabled:
        findings.append("context_caching.enabled must be true for static prefixes >= 10000 tokens")
    ttl = cache.get("ttl_minutes", 0)
    if cache_enabled and (not isinstance(ttl, int) or isinstance(ttl, bool) or ttl < 5 or ttl > 1440):
        findings.append("context_caching.ttl_minutes must be between 5 and 1440")

    b = policy.get("budgets", {})
    turns = b.get("max_turns_per_request", 0)
    if not isinstance(turns, int) or isinstance(turns, bool) or turns < 1 or turns > 20:
        findings.append("max_turns_per_request must be bounded between 1 and 20")
    max_tokens = b.get("max_output_tokens_per_turn", 0)
    if not isinstance(max_tokens, int) or isinstance(max_tokens, bool) or max_tokens < 1 or max_tokens > 16384:
        findings.append("max_output_tokens_per_turn must be bounded between 1 and 16384")
    cost = b.get("max_cost_usd_per_request", 0)
    if not isinstance(cost, (int, float)) or isinstance(cost, bool) or not (0 < cost <= 5.0):
        findings.append("max_cost_usd_per_request must be bounded between 0 and 5.0")
    cb = b.get("circuit_breaker_failure_threshold", 0)
    if not isinstance(cb, int) or isinstance(cb, bool) or cb < 1 or cb > 20:
        findings.append("circuit_breaker_failure_threshold must be between 1 and 20")

    mon = policy.get("monitoring", {})
    slo = mon.get("p95_latency_ms_slo", 0)
    if not isinstance(slo, (int, float)) or isinstance(slo, bool) or (isinstance(slo, float) and not math.isfinite(slo)) or slo <= 0:
        findings.append("p95_latency_ms_slo must be positive")
    labels = set(mon.get("cost_attribution_labels", []))
    if not {"tenant_id", "agent_id"}.issubset(labels):
        findings.append("cost_attribution_labels must include tenant_id and agent_id")

    roll = policy.get("rollout", {})
    pct = roll.get("canary_percent", 0)
    if not isinstance(pct, int) or isinstance(pct, bool) or pct < 1 or pct > 25:
        findings.append("canary_percent must be bounded between 1 and 25")
    if roll.get("auto_rollback") is not True:
        findings.append("rollout.auto_rollback must be true")
    raw_triggers = roll.get("rollback_triggers")
    triggers = [str(t).lower() for t in raw_triggers] if isinstance(raw_triggers, list) else []
    required_trigger_groups = (
        ("error", "5xx", "failure", "fault"),
        ("latency", "response time", "p95", "p99", "timeout"),
        ("cost", "spend", "usd"),
    )
    if not triggers or not all(
        any(keyword in trigger for trigger in triggers for keyword in group)
        for group in required_trigger_groups
    ):
        findings.append("rollout.rollback_triggers must cover error, latency, and cost breaches")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_policy(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
