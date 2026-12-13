# certifications/aws/lessons/38-aip-scenario-strategy-and-review/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/certification/certified-generative-ai-developer-professional/
# Credential-free mock review log scorer.
import argparse
import json
import math
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "mock-review-log.json"

DOMAINS = {
    "fm-integration-data-compliance": 31,
    "implementation-integration": 26,
    "ai-safety-security-governance": 20,
    "operational-efficiency-optimization": 12,
    "testing-validation-troubleshooting": 11,
}
WEAK = 0.6


ROOT = Path(__file__).resolve().parents[5]


def lesson_exists(path):
    return path.startswith("certifications/aws/lessons/") and (ROOT / path / "docs" / "en.md").is_file()


def counts_ok(plan):
    results = plan.get("results", {})
    return set(results) == set(DOMAINS) and all(
        isinstance(r.get(k), int) and not isinstance(r.get(k), bool) for r in results.values() for k in ("correct", "total")
    ) and all(0 <= r["correct"] <= r["total"] for r in results.values())


def domain_scores(plan):
    return {d: r["correct"] / r["total"] for d, r in plan["results"].items() if r["total"]}


def review_hours(plan):
    scores = domain_scores(plan)
    return {d: plan["review_hours"] * DOMAINS[d] / 100 for d, s in scores.items() if s < WEAK}


def validate(plan):
    issues = []
    if set(plan.get("results", {})) != set(DOMAINS):
        issues.append("record results for all five domains")
        return issues
    if not counts_ok(plan):
        issues.append("each domain needs integer counts with 0 <= correct <= total")
        return issues
    planned = plan.get("planned_hours", {})
    hours = [plan.get("review_hours")] + (list(planned.values()) if isinstance(planned, dict) else [None])
    if any(isinstance(h, bool) or not isinstance(h, (int, float)) or not 0 <= h < float("inf") for h in hours):
        issues.append("review_hours and planned_hours must be finite nonnegative numbers")
        return issues
    total = sum(r["total"] for r in plan["results"].values())
    if total != plan.get("items", 0):
        issues.append("domain totals must add up to the item count")
    missed = sum(r["total"] - r["correct"] for r in plan["results"].values())
    if len(plan.get("misses", [])) != missed:
        issues.append(f"log every miss: expected {missed}")
    items = [m.get("item") for m in plan.get("misses", [])]
    if len(set(items)) != len(items):
        issues.append("miss item IDs must be unique")
    for domain, result in plan["results"].items():
        logged = sum(1 for m in plan.get("misses", []) if m.get("domain") == domain)
        if logged != result["total"] - result["correct"]:
            issues.append(f"{domain} logs {logged} misses but its results show {result['total'] - result['correct']}")
    for miss in plan.get("misses", []):
        if not miss.get("constraint") or not lesson_exists(miss.get("lesson", "")):
            issues.append(f"miss {miss.get('item')} needs the missed constraint and a lesson path")
        if miss.get("domain") not in DOMAINS:
            issues.append(f"miss {miss.get('item')} has an unknown domain")
    for domain, hours in review_hours(plan).items():
        if plan.get("planned_hours", {}).get(domain, 0) + 1e-9 < hours:
            issues.append(f"{domain} is weak and needs at least {math.ceil(round(hours * 100, 6)) / 100:.2f} review hours")
    return issues


def report(plan):
    if not counts_ok(plan):
        print("scores skipped until all five domains are recorded")
        return
    for domain, score in domain_scores(plan).items():
        print(f"{domain:<38} {score:.0%}{'  weak' if score < WEAK else ''}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free mock review log scorer.")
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
