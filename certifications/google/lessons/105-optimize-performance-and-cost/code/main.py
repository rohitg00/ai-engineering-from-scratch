# Optimize Performance and Cost
# Lesson: certifications/google/lessons/105-optimize-performance-and-cost/docs/en.md
# Source: https://cloud.google.com/billing/docs/how-to/export-data-bigquery
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
from pathlib import Path


def evaluate(plan):
    findings = []
    baseline, candidate = plan["baseline"], plan["candidate"]
    if min(baseline["successes"], candidate["successes"]) <= 0:
        return ["Unit cost needs successful work in both windows"]
    if candidate["cost_cents"] * baseline["successes"] >= baseline["cost_cents"] * candidate["successes"]:
        findings.append("No improvement in cost per successful operation")
    if candidate["p95_ms"] > plan["latency_limit_ms"]:
        findings.append("Candidate exceeds the latency guardrail")
    if candidate["quality_bps"] < plan["quality_floor_bps"]:
        findings.append("Candidate misses the quality floor")
    if plan["spot"] and not plan["interruptible"]:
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
