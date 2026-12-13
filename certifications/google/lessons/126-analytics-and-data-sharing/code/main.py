# Lab for certifications/google/lessons/126-analytics-and-data-sharing/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def project(plan):
    return [
        {column: row[column] for column in plan["columns"]}
        for row in plan["rows"] if row["market"] in plan["allowed_markets"]
    ]


def validate(plan):
    issues = []
    if plan["consumer_region"] != plan["source_region"]:
        issues.append("location contract violated")
    if plan["direct_raw_access"]:
        issues.append("consumer bypasses sharing boundary")
    if not set(plan["columns"]) <= {"market", "day", "eval_cases"}:
        issues.append("projection exposes unapproved columns")
    if not set(plan["allowed_markets"]) <= {"fr"}:
        issues.append("projection exposes unapproved markets")
    if plan["bytes_processed"] > plan["bytes_budget"]:
        issues.append("scan exceeds budget")
    return issues


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "serving.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
