# Lab for certifications/google/lessons/128-data-workload-operations/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def diagnose(plan):
    if plan["freshness_minutes"] <= plan["max_freshness"]:
        return "observe"
    if not plan["source_healthy"]:
        return "restore-upstream"
    if plan["queue_ms"] >= plan["saturation_ms"] and plan["slot_utilization"] >= 0.9:
        return "isolate-capacity"
    return "inspect-stages"


def validate(plan):
    issues = []
    if diagnose(plan) != plan["repair"]:
        issues.append("repair is not supported by telemetry")
    if plan["replay_partition"] != plan["target_partition"]:
        issues.append("replay targets the wrong partition")
    if plan["recovery_freshness"] > plan["max_freshness"]:
        issues.append("freshness not restored")
    if not plan["restore_verified"]:
        issues.append("restore evidence missing")
    return issues


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "recovery.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
