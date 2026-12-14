# certifications/google/lessons/46-cloud-run-mcp-service-capstone/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/run/docs/authenticating/service-to-service
# Credential-free validation of the lesson's JSON plan.
import argparse
import re
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "mcp-release.json"


RELEASE_EVENTS = [
    "deployed", "anonymous-denied", "authorized-tool-listed",
    "approved-source-returned", "restricted-source-withheld",
    "alert-verified", "rollback-rehearsed",
    "teardown-verified",
]
REQUIRED_RESOURCES = {
    "service", "repository", "alert", "budget", "caller-account", "runtime-account",
}

def validate(plan):
    issues = []
    caller = plan.get("caller")
    created = set(plan.get("created", []))
    if not re.fullmatch(r".+@sha256:[0-9a-f]{64}", plan.get("image", "")):
        issues.append("image digest is required")
    if plan.get("iam_check") is not True or not caller or not plan.get("runtime") or caller == plan.get("runtime") or caller in {"allUsers", "allAuthenticatedUsers"} or plan.get("invokers") != [caller]:
        issues.append("invocation must use IAM and distinct identities")
    maximum, minimum = plan.get("max_instances"), plan.get("min_instances")
    if type(maximum) is not int or not 1 <= maximum <= 3 or type(minimum) is not int or minimum != 0:
        issues.append("lab scaling limits are outside policy")
    if not (0 < plan.get("budget_usd", 0) <= 25 and 0 < plan.get("timebox_minutes", 0) <= 60 and {50, 90, 100}.issubset(plan.get("budget_alerts", []))):
        issues.append("budget notifications or timebox are missing")
    if plan.get("events") != RELEASE_EVENTS:
        issues.append("release evidence is incomplete or out of order")
    if not REQUIRED_RESOURCES.issubset(created) or created != set(plan.get("deleted", [])):
        issues.append("teardown inventory is incomplete")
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
