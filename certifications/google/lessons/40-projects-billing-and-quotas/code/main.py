# certifications/google/lessons/40-projects-billing-and-quotas/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/billing/docs/how-to/budgets
# Credential-free validation of the lesson's JSON plan.
import argparse
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "project-setup.json"


def validate(plan):
    issues = []
    if plan.get("folder") != "training":
        issues.append("wrong folder")
    if plan.get("billing_account") != "sandbox-payer":
        issues.append("billing link")
    if not 0 < plan.get("budget_usd", 0) <= 25 or not {50, 90, 100}.issubset(plan.get("alerts_percent", [])):
        issues.append("budget notifications")
    if not plan.get("billing_export"):
        issues.append("billing export")
    if not {"run.googleapis.com", "artifactregistry.googleapis.com"}.issubset(plan.get("apis", [])):
        issues.append("API enablement")
    if not plan.get("regional_support"):
        issues.append("regional availability")
    used, requested, quota = (plan.get(field) for field in ("used", "requested", "quota"))
    if "used" not in plan:
        issues.append("current quota usage is required")
    elif not all(type(value) in (int, float) and 0 <= value < float("inf") for value in (used, requested, quota)):
        issues.append("quota values must be nonnegative numbers")
    elif requested + used > quota:
        issues.append("quota headroom")
    if not (plan.get("observability") and plan.get("inventory")):
        issues.append("operational baseline")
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
