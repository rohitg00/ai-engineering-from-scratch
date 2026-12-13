# certifications/aws/lessons/34-retrieval-and-pipeline-performance/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/opensearch-service/latest/developerguide/knn.html
# Credential-free selector for ANN parameters from a measured sweep.
import argparse
import json
import math
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "retrieval-tuning.json"

def num(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def valid_row(row):
    ef = row.get("ef_search")
    if isinstance(ef, bool) or not isinstance(ef, int) or ef < 1:
        return False
    return num(row.get("recall_at_k")) and 0 <= row["recall_at_k"] <= 1 and num(row.get("p95_ms")) and row["p95_ms"] >= 0


def choose(plan):
    target, budget = plan["recall_target"], plan["latency_budget_ms"]
    ok = [s for s in plan["sweep"] if valid_row(s) and s["recall_at_k"] >= target and s["p95_ms"] <= budget]
    return min(ok, key=lambda s: (s["ef_search"], s["p95_ms"]))["ef_search"] if ok else None


def validate(plan):
    issues = []
    bad = [s.get("ef_search") for s in plan.get("sweep", []) if not valid_row(s)]
    if bad:
        issues.append(f"sweep rows {bad} need a positive integer ef_search, recall from 0 to 1 and a nonnegative p95")
    target, budget = plan.get("recall_target"), plan.get("latency_budget_ms")
    if not num(target) or not 0 <= target <= 1 or not num(budget) or budget < 0:
        issues.append("set a recall target from 0 to 1 and a nonnegative latency budget")
        return issues
    best = choose(plan)
    if best is None:
        issues.append("no setting meets the recall target within the latency budget")
    elif plan.get("selected_ef_search") != best:
        issues.append(f"select ef_search {best}")
    if plan.get("filter_mode") != "efficient-filter":
        for q in plan.get("selective_queries", []):
            if q["matching_docs_in_top_k"] < plan.get("k", 5):
                issues.append(f"query {q['id']} returns too few results with post-filtering")
    cache = plan.get("cache", {})
    if not num(cache.get("ttl_seconds")) or cache["ttl_seconds"] <= 0 or not cache.get("invalidate_on_sync"):
        issues.append("retrieval cache needs a TTL and invalidation on sync")
    if len({s.get("ef_search") for s in plan.get("sweep", [])}) < 3:
        issues.append("measure at least three settings")
    return issues


def report(plan):
    for s in filter(valid_row, plan.get("sweep", [])):
        print(f"ef_search {s['ef_search']:<4} recall {s['recall_at_k']:.2f} p95 {s['p95_ms']} ms")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free selector for ANN parameters from a measured sweep.")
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
