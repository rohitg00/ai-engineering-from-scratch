# certifications/aws/lessons/25-model-deployment-and-capacity/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/bedrock/service-tiers/
# Credential-free capacity and deployment option checker.
import argparse
import math
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "capacity-plan.json"

def number(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def ready(workload):
    if not isinstance(workload.get("interactive"), bool):
        return False
    if workload.get("custom_model") and workload.get("custom_requires_provisioned"):
        return True
    field, limit = ("busy_hours_per_day", 24) if workload["interactive"] else ("turnaround_hours", float("inf"))
    return field not in workload or (number(workload[field]) and 0 <= workload[field] <= limit)


def recommend(workload):
    if workload.get("custom_model") and workload.get("custom_requires_provisioned"):
        return "provisioned"
    if workload["interactive"] is False:
        return "batch" if workload.get("turnaround_hours", 0) >= 1 else "flex"
    if workload.get("busy_hours_per_day", 0) >= 16 and workload.get("steady", False):
        return "provisioned"
    return "priority" if workload.get("latency_critical") else "standard"


def validate(plan):
    issues = []
    for workload in plan.get("workloads", []):
        name = workload.get("id")
        if not isinstance(workload.get("interactive"), bool):
            issues.append(f"workload {name} needs a true or false interactive flag")
            continue
        if not ready(workload):
            issues.append(f"workload {name} needs numeric turnaround_hours and busy_hours_per_day")
            continue
        expected = recommend(workload)
        if workload.get("option") != expected:
            issues.append(f"workload {name} should use {expected}")
        if workload.get("option") == "provisioned":
            peak, capacity = workload.get("peak_tpm"), workload.get("provisioned_tpm")
            if not number(peak) or peak < 0 or not number(capacity) or capacity <= 0:
                issues.append(f"workload {name} needs peak and provisioned TPM values")
            elif peak > 0.8 * capacity:
                issues.append(f"workload {name} needs 20% headroom over peak")
            if workload.get("term") not in {"none", "1-month", "6-month"}:
                issues.append(f"workload {name} needs a valid commitment term")
        if workload.get("smaller_model") and not workload.get("smaller_model_eval"):
            issues.append(f"workload {name} must evaluate the smaller model before switching")
    return issues


def report(plan):
    for workload in plan.get("workloads", []):
        print(f"{str(workload.get('id')):<14} plan {str(workload.get('option')):<12} recommended {recommend(workload) if ready(workload) else 'unknown'}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free capacity and deployment option checker.")
    parser.add_argument("plan", nargs="?", type=Path, default=DEFAULT_PLAN)
    args = parser.parse_args(argv)
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    issues = validate(plan)
    report(plan)
    for issue in issues:
        print(f"BLOCK: {issue}")
    print("PASS" if not issues else f"FAIL: {len(issues)} blocking issue(s)")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
