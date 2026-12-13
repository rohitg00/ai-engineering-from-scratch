# certifications/google/lessons/41-compute-and-deployment/docs/en.md
# Standard guide: https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf
# Product reference: https://cloud.google.com/compute/docs/instances
# Credential-free validation of the lesson's JSON plan.
import argparse
import json
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "compute-fit.json"


TARGETS = {
    "os-control": "Compute Engine",
    "kubernetes-api": "GKE",
    "http-container": "Cloud Run",
    "event-function": "Cloud Run functions",
    "managed-agent-sessions": "Agent Runtime",
}


def validate(plan):
    issues = []
    if plan.get("target") != TARGETS.get(plan.get("needs")) or plan.get("needs") not in TARGETS:
        issues.append("platform mismatch")
    if not plan.get("artifact"):
        issues.append("missing release artifact")
    if plan.get("target") == "Compute Engine" and not plan.get("os_login"):
        issues.append("VM access policy")
    if plan.get("spot") and not plan.get("interruptible"):
        issues.append("Spot interruption risk")
    if plan.get("target") == "GKE" and plan.get("cluster_mode") not in {"Autopilot", "Standard"}:
        issues.append("GKE mode is missing")
    if plan.get("needs") == "event-function" and (not plan.get("event_trigger") or not plan.get("idempotent")):
        issues.append("event retry safety")
    if plan.get("requires_gpu") and not plan.get("gpu_supported_in_region"):
        issues.append("GPU support was not checked")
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
