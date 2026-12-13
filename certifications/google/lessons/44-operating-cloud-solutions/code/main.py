# certifications/google/lessons/44-operating-cloud-solutions/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/monitoring/docs
# Credential-free validation of the lesson's JSON plan.
import argparse
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "operations.json"


def recommend(plan):
    if plan.get("service_incident"):
        return "check-provider-incident"
    if min(plan.get("canary_requests", 0), plan.get("stable_requests", 0)) < 50:
        return "collect-samples"
    canary_rate = plan["canary_errors"] / plan["canary_requests"]
    stable_rate = plan["stable_errors"] / plan["stable_requests"]
    if canary_rate >= 0.05 and stable_rate < 0.05:
        return "rollback"
    return "investigate-shared-dependencies" if stable_rate >= 0.05 else "continue-canary"

def validate(plan):
    issues = []
    counts = [(plan.get(f"{group}_errors"), plan.get(f"{group}_requests")) for group in ("canary", "stable")]
    if not all(type(errors) is int and type(requests) is int and 0 <= errors <= requests for errors, requests in counts):
        issues.append("error and request counts are inconsistent")
    elif plan.get("decision") != recommend(plan):
        issues.append("decision does not match the incident evidence")
    if not plan.get("backup_restore_verified"):
        issues.append("restore readiness is unverified")
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__ or "Validate the offline lesson plan.")
    parser.add_argument("plan", type=Path, nargs="?", default=DEFAULT_PLAN)
    args = parser.parse_args()
    try:
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        if not isinstance(plan, dict):
            raise ValueError("plan must be a JSON object")
        issues = validate(plan)
    except (OSError, AttributeError, KeyError, TypeError, ValueError) as exc:
        parser.exit(1, f"Invalid plan: {exc}\n")
    for issue in issues:
        print(f"BLOCKED: {issue}")
    if not issues:
        print("PASS: offline plan accepted")
    return int(bool(issues))


if __name__ == "__main__":
    raise SystemExit(main())
