# Lab for certifications/google/lessons/120-data-system-design/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def validate(plan):
    issues = []
    for name, region in plan["datasets"].items():
        if region not in plan["allowed_regions"]:
            issues.append(f"{name} violates residency")
    for identity, allowed in (("reader", {"curated.read"}), ("writer", {"raw.read", "curated.write"})):
        if set(plan["grants"].get(identity, [])) != allowed:
            issues.append(f"{identity} grants do not match contract")
    if plan["loss"] > plan["rpo"]:
        issues.append("recovery point missed")
    if plan["recovery"] > plan["rto"]:
        issues.append("recovery time missed")
    if not plan["environment_isolated"]:
        issues.append("development shares production access")
    return issues


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "design.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
