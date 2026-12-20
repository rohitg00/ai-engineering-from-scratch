# Lab for certifications/google/lessons/127-data-for-ml-and-rag/docs/en.md.
# Source: Google Cloud Professional Data Engineer v4.2 standard exam guide.
# This local model uses synthetic observations, not service guarantees.
# Run with the standard library; no cloud credentials are required.
import json
from pathlib import Path
import sys


def select_feature(plan):
    eligible = [
        feature for feature in plan["features"]
        if feature["entity"] == plan["entity"]
        and max(feature["time"], feature["available"]) <= plan["prediction_time"]
    ]
    return max(eligible, key=lambda feature: (feature["time"], feature["available"]))["value"] if eligible else None


def validate(plan):
    issues = []
    if select_feature(plan) != plan["expected_value"]:
        issues.append("point-in-time feature differs")
    chunks = [chunk for chunk in plan["chunks"] if plan["principal"] in chunk["readers"]]
    if not all(chunk["source"] for chunk in chunks):
        issues.append("visible chunk has no provenance")
    if sorted(chunk["id"] for chunk in chunks) != sorted(plan["expected_chunks"]):
        issues.append("retrieval scope differs")
    return issues


FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "features-rag.json"


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else FIXTURE
    issues = validate(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps({"passed": not issues, "issues": issues}, indent=2))
    return bool(issues)


if __name__ == "__main__":
    raise SystemExit(main())
