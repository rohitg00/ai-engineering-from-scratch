# Manage Service Reliability and Incidents
# Lesson: certifications/google/lessons/103-manage-service-reliability/docs/en.md
# Source: https://cloud.google.com/stackdriver/docs/solutions/slo-monitoring
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
from pathlib import Path


def evaluate(plan):
    findings = []
    total = plan["eligible_requests"]
    failures = plan["bad_requests"]
    target = plan["target_per_million"]
    if not (0 <= failures <= total and total > 0 and 0 < target < 1_000_000):
        return ["Invalid SLI measurement"]
    if failures * 1_000_000 >= total * (1_000_000 - target):
        findings.append("Freeze discretionary changes: error budget depleted")
    if plan["forecast_qps"] > min(plan["tested_qps"], plan["quota_qps"]):
        findings.append("Resolve tested capacity or quota shortfall")
    if not plan["incident_owner"]:
        findings.append("Assign an incident owner")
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
