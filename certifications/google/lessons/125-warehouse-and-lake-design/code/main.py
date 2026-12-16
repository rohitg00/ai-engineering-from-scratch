# Lab for certifications/google/lessons/125-warehouse-and-lake-design/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys

from collections import Counter


def validate(plan):
    issues = []
    keys = Counter(row["model_version"] for row in plan["dimension"])
    request_ids = [row["request_id"] for row in plan["facts"]]
    if len(request_ids) != len(set(request_ids)):
        issues.append("fact grain violated")
    if any(keys[row["model_version"]] == 0 for row in plan["facts"]):
        issues.append("missing dimension match")
    if any(keys[row["model_version"]] > 1 for row in plan["facts"]):
        issues.append("join fans out")
    total = sum(row["tokens"] * keys[row["model_version"]] for row in plan["facts"])
    if total != plan["expected_total"]:
        issues.append("joined total differs")
    if any(not plan["catalog"].get(key) for key in ("owner", "classification", "lineage")):
        issues.append("catalog metadata incomplete")
    return issues


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "warehouse.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
