# Optimize Performance and Cost
# Lesson: certifications/google/lessons/105-optimize-performance-and-cost/docs/en.md
# Source: https://cloud.google.com/billing/docs/how-to/export-data-bigquery
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
import math
from pathlib import Path


def finite_number(data, key, *, allow_null=False):
    value = data[key]
    if allow_null and value is None:
        return None
    if type(value) is int or (type(value) is float and math.isfinite(value)):
        return value
    raise ValueError(f"{key} must be a finite number")


def evaluate(plan):
    findings = []
    baseline, candidate = plan["baseline"], plan["candidate"]
    baseline_successes = finite_number(baseline, "successes")
    candidate_successes = finite_number(candidate, "successes")
    baseline_cost = finite_number(baseline, "cost_cents")
    candidate_cost = finite_number(candidate, "cost_cents")
    latency = finite_number(candidate, "p95_ms", allow_null=candidate_successes == 0)
    latency_limit = finite_number(plan, "latency_limit_ms")
    quality = finite_number(candidate, "quality_bps")
    quality_floor = finite_number(plan, "quality_floor_bps")
    spot, interruptible = plan["spot"], plan["interruptible"]
    if not isinstance(spot, bool) or not isinstance(interruptible, bool):
        raise ValueError("spot and interruptible must be booleans")
    if min(baseline_successes, candidate_successes) <= 0:
        return ["Unit cost needs successful work in both windows"]
    if candidate_cost * baseline_successes >= baseline_cost * candidate_successes:
        findings.append("No improvement in cost per successful operation")
    if latency > latency_limit:
        findings.append("Candidate exceeds the latency guardrail")
    if quality < quality_floor:
        findings.append("Candidate misses the quality floor")
    if spot and not interruptible:
        findings.append("Use non-Spot capacity for noninterruptible work")
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", nargs="?", type=Path,
                        default=Path(__file__).resolve().parents[1] / "outputs" / "review.json")
    args = parser.parse_args()
    try:
        findings = evaluate(json.loads(args.plan.read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(2, f"Invalid review packet: {exc}\n")
    print(json.dumps({"decision": "hold" if findings else "clear", "findings": findings}, indent=2))
    return int(bool(findings))


if __name__ == "__main__":
    raise SystemExit(main())
