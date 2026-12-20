# Release Applications, Infrastructure, and Models
# Lesson: certifications/google/lessons/102-release-apps-infrastructure-and-models/docs/en.md
# Source: https://cloud.google.com/deploy/docs/deployment-strategies
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
from pathlib import Path


def evaluate(plan):
    checks = {
        "application": ("smoke_passed", "slo_guardrail_passed"),
        "infrastructure": ("reviewed_plan", "restore_rehearsed"),
        "model": ("offline_eval_passed", "serving_guardrail_passed"),
    }
    kind = plan["workload"]
    if kind not in checks:
        return ["Unknown workload type"]
    findings = [key for key in checks[kind] if plan.get(key) is not True]
    if kind != "infrastructure":
        requests, minimum = plan["requests"], plan["minimum_requests"]
        if type(requests) is not int or type(minimum) is not int:
            raise ValueError("Canary traffic counts must be integers")
        if requests < 0 or minimum <= 0:
            raise ValueError("Canary requests cannot be negative and the minimum must be positive")
        if requests < minimum:
            findings.append("Insufficient canary traffic")
    if not plan["previous_release"]:
        findings.append("No identified rollback release")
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
