# Lab for certifications/google/lessons/121-data-migration-validation/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def validate(plan):
    issues = []
    if not plan["snapshot_offset"] <= plan["applied_offset"] <= plan["source_offset"]:
        issues.append("offsets out of order")
    elif plan["applied_offset"] != plan["source_offset"]:
        issues.append("target has not reached write fence")
    source, target = plan["source"], plan["target"]
    for key in sorted(source.keys() | target.keys()):
        if key not in source or key not in target or source[key] != target[key]:
            issues.append(f"mismatch for {key}")
    if plan["lag_seconds"] > plan["max_lag_seconds"]:
        issues.append("replication lag exceeds budget")
    if not plan["rollback_ready"]:
        issues.append("rollback not rehearsed")
    return issues


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "cutover.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
