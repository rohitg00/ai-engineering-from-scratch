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
    first, complete = {}, {}
    model = plan["model"]
    for stage in plan["stages"]:
        start = max((complete[d] for d in stage.get("after", [])), default=0)
        if stage.get("kind") == "generate":
            first[stage["name"]] = start + model["prefill_ms_per_1k"] * model["input_tokens"] / 1000
            complete[stage["name"]] = first[stage["name"]] + model["max_output_tokens"] / model["output_tokens_per_second"] * 1000
        else:
            first[stage["name"]] = complete[stage["name"]] = start + stage["ms"]
    return first, complete


def latency(plan):
    first, complete = finish_times(plan)
    return first[plan["first_token_stage"]], max(complete.values())


def dependency_issue(plan):
    model = plan.get("model")
    fields = ("prefill_ms_per_1k", "input_tokens", "max_output_tokens", "output_tokens_per_second")
    if not isinstance(model, dict) or any(isinstance(model.get(f), bool) or not isinstance(model.get(f), (int, float)) or not 0 <= model[f] < float("inf") for f in fields) or model["output_tokens_per_second"] <= 0:
        return "model timings must be finite numbers with a positive output_tokens_per_second"
    names = [s["name"] for s in plan.get("stages", [])]
    if len(names) != len(set(names)):
        return "stage names must be unique"
    kinds = {s["name"]: s.get("kind") for s in plan.get("stages", [])}
    if kinds.get(plan.get("first_token_stage"), "missing") != "generate":
        return "first_token_stage must name a generate stage"
    for stage in plan.get("stages", []):
        if any(d not in names[:names.index(stage["name"])] for d in stage.get("after", [])):
            return f"stage {stage['name']} depends on a later or unknown stage"
    return None


def validate(plan):
    issues = []
    problem = dependency_issue(plan)
    if problem:
        issues.append(problem)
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
    if dependency_issue(plan):
        print("timings skipped until stage dependencies validate")
        return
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
