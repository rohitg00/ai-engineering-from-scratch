# certifications/google/lessons/43-networking-and-infrastructure-as-code/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/vpc/docs/vpc
# Credential-free validation of the lesson's JSON plan.
import argparse
from ipaddress import ip_network
from itertools import combinations
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "network-plan.json"


def validate(plan):
    issues = []
    try:
        subnets = [ip_network(block) for block in plan.get("subnets", [])]
        source = ip_network(plan["ingress"]) if plan.get("ingress") else None
    except ValueError:
        return ["invalid network prefix"]
    if source is None:
        issues.append("an explicit ingress source is required")
    if not subnets or any(a.overlaps(b) for a, b in combinations(subnets, 2)):
        issues.append("subnets are missing or overlap")
    if plan.get("internal") and source is not None and source.prefixlen == 0:
        issues.append("public ingress is not allowed for this internal app")
    if plan.get("port") != 443 or not plan.get("target"):
        issues.append("firewall must target the app on port 443")
    if not plan.get("reviewed"):
        issues.append("review the infrastructure plan before apply")
    if plan.get("destructive_changes", 0) > 0 and not plan.get("delete_approved"):
        issues.append("explicit approval is required for deletions")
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
