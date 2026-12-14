# Lab for certifications/google/lessons/122-batch-data-pipelines/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
from copy import deepcopy
import json
from pathlib import Path
import sys


def transform(rows):
    accepted, rejected, seen = [], [], set()
    for row in rows:
        if not isinstance(row, dict):
            rejected.append(row)
            continue
        key, token_count = row.get("id"), row.get("token_count")
        if not isinstance(key, str) or not key or key in seen or type(token_count) is not int or token_count < 0:
            rejected.append(row)
        else:
            accepted.append(row)
            seen.add(key)
    return accepted, rejected


def publish(tables, plan):
    accepted, rejected = transform(plan["rows"])
    if len(accepted) != plan["expected_accepted"]:
        return ["accepted row count did not reconcile"]
    if sum(row["token_count"] for row in accepted) != plan["expected_tokens"]:
        return ["accepted token count did not reconcile"]
    if len(rejected) != plan["expected_rejects"]:
        return ["reject count did not reconcile"]
    tables[plan["partition"]] = {"generation": plan["generation"], "rows": deepcopy(accepted)}
    return []


def validate(plan):
    return publish({}, plan)


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "batch.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
