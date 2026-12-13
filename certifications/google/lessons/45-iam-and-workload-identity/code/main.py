# certifications/google/lessons/45-iam-and-workload-identity/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/iam/docs/overview
# Credential-free validation of the lesson's JSON plan.
import argparse
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "iam.json"


BASIC = {"roles/owner", "roles/editor", "roles/viewer"}

def validate(plan):
    issues = []
    identities = [plan.get(role) for role in ("deployer", "caller", "runtime")]
    deployer, caller, runtime = identities
    bindings = {(b.get("principal"), b.get("role"), b.get("resource"))
                for b in plan.get("bindings", [])}
    expected = {
        (deployer, "roles/iam.serviceAccountUser", f"serviceAccount/{runtime}"),
        (caller, "roles/run.invoker", "service/policy-retrieval"),
        (runtime, "roles/storage.objectViewer", "bucket/policy-corpus"),
    }
    if not all(identities) or len(set(identities)) != 3:
        issues.append("deployment, caller and runtime identities must be distinct")
    if plan.get("long_lived_keys") is not False:
        issues.append("keys must be short-lived")
    if any(p in {"allUsers", "allAuthenticatedUsers"} or r in BASIC for p, r, _ in bindings):
        issues.append("public or basic role grant")
    if BASIC.intersection(plan.get("inherited_roles", [])):
        issues.append("inherited basic role")
    if bindings != expected:
        issues.append("required least-privilege grants are missing or extra")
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
