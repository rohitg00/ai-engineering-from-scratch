# certifications/aws/lessons/32-token-and-cost-optimization/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-caching.html
# Credential-free token cost estimator and cost plan check.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "cost-plan.json"

def effective_hit_rate(plan):
    layout = plan.get("prompt_layout", [])
    if not plan["caching"]["enabled"] or "cache_point" not in layout:
        return 0.0
    prefix = layout[:layout.index("cache_point")]
    if any(part in prefix for part in plan.get("variable_parts", [])):
        return 0.0
    return plan["caching"]["hit_rate"]


def part_tokens(ctx):
    return {
        "system": ctx["system_tokens"],
        "tools": ctx["tool_tokens"],
        "history": ctx["turn_tokens"] * ctx["history_turns"],
        "retrieved": ctx["chunk_tokens"] * ctx["chunks"],
        "user": ctx["user_tokens"],
    }


def cached_tokens(plan):
    layout = plan.get("prompt_layout", [])
    if not plan["caching"]["enabled"] or "cache_point" not in layout:
        return 0
    tokens = part_tokens(plan["context"])
    return sum(tokens.get(part, 0) for part in layout[:layout.index("cache_point")])


def request_cost(plan):
    p, ctx = plan["prices_per_1k"], plan["context"]
    total = sum(part_tokens(ctx).values())
    cached = cached_tokens(plan)
    hit = effective_hit_rate(plan)
    cost = cached * (hit * p["cache_read"] + (1 - hit) * p.get("cache_write", p["input"])) / 1000
    cost += (total - cached) * p["input"] / 1000
    cost += ctx["max_output_tokens"] * p["output"] / 1000
    return cost


def monthly_cost(plan):
    return request_cost(plan) * plan["requests_per_month"]


def numeric_issue(plan):
    layout = plan.get("prompt_layout", [])
    if len(layout) != len(set(layout)):
        return "list each prompt part once in the layout"
    rate = plan.get("caching", {}).get("hit_rate")
    if plan.get("caching", {}).get("enabled") and (isinstance(rate, bool) or not isinstance(rate, (int, float)) or not 0 <= rate <= 1):
        return "cache hit rate must be between 0 and 1"
    cap = plan.get("context", {}).get("max_output_tokens")
    if isinstance(cap, bool) or not isinstance(cap, (int, float)) or not 0 < cap < float("inf"):
        return "cap output tokens"
    requests = plan.get("requests_per_month")
    if isinstance(requests, bool) or not isinstance(requests, (int, float)) or not 0 <= requests < float("inf"):
        return "requests_per_month must be a nonnegative number"
    return None


def validate(plan):
    issues = []
    layout = plan.get("prompt_layout", [])
    if plan.get("caching", {}).get("enabled") and "cache_point" not in layout:
        issues.append("place a cache point after the static prefix")
    if "cache_point" in layout and any(layout.index(v) < layout.index("cache_point") for v in plan.get("variable_parts", []) if v in layout):
        issues.append("variable content must come after the cache point")
    problem = numeric_issue(plan)
    if problem:
        issues.append(problem)
        return issues
    if plan.get("context", {}).get("history_turns", 0) > 8 and not plan.get("context", {}).get("summarize_history"):
        issues.append("summarize history beyond 8 turns")
    cheaper = plan.get("cheaper_model")
    if cheaper and cheaper.get("eval_score", 0) < plan.get("quality_threshold", 1):
        issues.append("cheaper model fails the quality threshold")
    estimate = monthly_cost(plan)
    if estimate > plan.get("monthly_budget_usd", 0):
        issues.append(f"estimated {estimate:.0f} USD exceeds the monthly budget")
    if not plan.get("budget_alert"):
        issues.append("set an AWS Budgets alert")
    return issues


def report(plan):
    if numeric_issue(plan):
        print("estimate skipped until the cost inputs validate")
        return
    print(f"per request {request_cost(plan):.5f} USD, monthly {monthly_cost(plan):.0f} USD")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free token cost estimator and cost plan check.")
    parser.add_argument("plan", nargs="?", type=Path, default=DEFAULT_PLAN)
    args = parser.parse_args(argv)
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    issues = validate(plan)
    report(plan)
    for issue in issues:
        print(f"BLOCK: {issue}")
    print("PASS" if not issues else f"FAIL: {len(issues)} blocking issue(s)")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
