# Govern DevOps Environments
# Lesson: certifications/google/lessons/100-govern-devops-environments/docs/en.md
# Source: https://cloud.google.com/resource-manager/docs/organization-policy/overview
# Offline policy rehearsal; does not call Google Cloud.
import argparse
from collections import Counter
import json
from pathlib import Path


def evaluate(plan):
    findings = []
    permitted_regions = set(plan["permitted_regions"])
    identity_uses = Counter(env["identity"] for env in plan["environments"])
    for env in plan["environments"]:
        name = env["name"]
        if env["region"] not in permitted_regions:
            findings.append(f"{name}: region outside approved footprint")
        if env["project"] == plan["network_host"]:
            findings.append(f"{name}: workload belongs in a service project")
        if identity_uses[env["identity"]] > 1:
            findings.append(f"{name}: deployment identity crosses environment boundary")
        if env["terraform_deletions"] and not env["approved_deletions"]:
            findings.append(f"{name}: review destructive infrastructure changes")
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
