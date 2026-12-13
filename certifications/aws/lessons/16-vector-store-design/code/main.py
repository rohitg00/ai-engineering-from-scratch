# certifications/aws/lessons/16-vector-store-design/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base-setup.html
# Credential-free check of a vector store design.
import argparse
import json
import math
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "vector-store-design.json"

REQUIRED_METADATA = {"doc_id", "source", "last_modified", "domain", "access_label"}


def num(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def validate(plan):
    issues = []
    if not REQUIRED_METADATA <= set(plan.get("metadata", [])):
        issues.append(f"metadata must include {sorted(REQUIRED_METADATA)}")
    if "access_label" not in plan.get("mandatory_filters", []):
        issues.append("every query must filter on access_label")
    for index in plan.get("indexes", []):
        shards = index.get("primary_shards")
        if isinstance(shards, bool) or not isinstance(shards, int) or shards < 1:
            issues.append(f"index {index.get('name')} needs a positive shard count")
            continue
        if not num(index.get("size_gib")) or index["size_gib"] < 0:
            issues.append(f"index {index.get('name')} needs a nonnegative size_gib")
            continue
        size = index["size_gib"] / shards
        if not 10 <= size <= 30:
            issues.append(f"index {index.get('name')} shards are {size:.1f} GiB, outside 10-30 GiB")
    domains = [i.get("domain") for i in plan.get("indexes", [])]
    if len(domains) != len(set(domains)):
        issues.append("give each domain its own index")
    sync = plan.get("sync", {})
    if sync.get("mode") != "incremental" or not sync.get("trigger"):
        issues.append("use incremental sync with a change trigger")
    target = sync.get("freshness_target_minutes")
    if not num(target) or target < 0:
        issues.append("freshness target must be a nonnegative number of minutes")
    elif not num(plan.get("freshness_requirement_minutes", 0)) or plan.get("freshness_requirement_minutes", 0) < 0:
        issues.append("freshness requirement must be a nonnegative number of minutes")
    elif target > plan.get("freshness_requirement_minutes", 0):
        issues.append("freshness target exceeds the requirement")
    if not sync.get("handles_deletes"):
        issues.append("deleted documents must leave the index")
    return issues


def report(plan):
    for index in plan.get("indexes", []):
        print(f"{str(index.get('name')):<16} {index.get('size_gib')} GiB over {index.get('primary_shards')} shards")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a vector store design.")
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
