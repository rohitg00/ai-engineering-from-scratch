# Lab for certifications/google/lessons/124-data-storage-selection/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def select(plan):
    eligible = [
        service for service in plan["services"]
        if plan["pattern"] in service["patterns"]
        and plan["region"] in service["regions"]
        and (not plan["transactions"] or service["transactions"])
        and service["p95_ms"] <= plan["max_p95_ms"]
    ]
    return min(eligible, key=lambda service: (service["monthly"], service["name"]))["name"] if eligible else None


def validate(plan):
    actual = select(plan)
    return [] if actual == plan["expected"] else [f"selected {actual}"]


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "storage.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
