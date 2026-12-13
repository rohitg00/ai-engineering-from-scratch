# certifications/aws/lessons/33-latency-and-throughput-optimization/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/latency-optimized-inference.html
# Credential-free critical-path latency calculator.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "latency-budget.json"

def finish_times(plan):
    done = {}
    for stage in plan["stages"]:
        start = max((done[d] for d in stage.get("after", [])), default=0)
        ms = stage["ms"]
        if stage.get("kind") == "generate":
            ms = plan["model"]["prefill_ms_per_1k"] * plan["model"]["input_tokens"] / 1000
        done[stage["name"]] = start + ms
    return done


def latency(plan):
    done = finish_times(plan)
    ttft = done[plan["first_token_stage"]]
    gen = plan["model"]["max_output_tokens"] / plan["model"]["output_tokens_per_second"] * 1000
    return ttft, ttft + gen


def validate(plan):
    issues = []
    names = [s["name"] for s in plan.get("stages", [])]
    for stage in plan.get("stages", []):
        if any(d not in names[:names.index(stage["name"])] for d in stage.get("after", [])):
            issues.append(f"stage {stage['name']} depends on a later or unknown stage")
            return issues
    ttft, total = latency(plan)
    budget = plan.get("budget_ms", {})
    if ttft > budget.get("ttft", 0):
        issues.append(f"TTFT {ttft:.0f} ms exceeds {budget.get('ttft')} ms")
    if total > budget.get("total", 0):
        issues.append(f"total {total:.0f} ms exceeds {budget.get('total')} ms")
    if not plan.get("streaming"):
        issues.append("stream interactive responses")
    if plan.get("percentile") not in {"p95", "p99"}:
        issues.append("set the budget on p95 or p99, not the average")
    return issues


def report(plan):
    ttft, total = latency(plan)
    print(f"TTFT {ttft:.0f} ms, total {total:.0f} ms")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free critical-path latency calculator.")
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
