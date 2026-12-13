# certifications/aws/lessons/15-data-validation-and-multimodal-inputs/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
# Credential-free check of an FM input validation pipeline.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "input-pipeline.json"

ROUTES = {"text": "normalize", "image": "multimodal", "audio": "transcribe", "table": "tabular"}


def decide(plan, record):
    rules = plan["rules"]
    kind = record.get("type")
    if kind not in ROUTES:
        return "quarantine: unsupported type"
    if any(not record.get(field) for field in rules["required_fields"]):
        return "quarantine: missing required field"
    if record.get("size_mb", 0) > rules["max_size_mb"].get(kind, 0):
        return "quarantine: too large"
    if kind == "table" and set(rules["table_columns"]) - set(record.get("columns", [])):
        return "quarantine: schema mismatch"
    return "pass: " + plan["routes"][kind]


def to_converse(text, system):
    return {"system": [{"text": system}], "messages": [{"role": "user", "content": [{"text": text}]}]}


def validate(plan):
    issues = []
    if set(plan.get("routes", {})) != set(ROUTES) or plan.get("routes", {}).get("audio") != "transcribe":
        issues.append("route every modality, and audio through transcription")
    if not plan.get("quarantine_prefix", "").startswith("s3://"):
        issues.append("failed records need an S3 quarantine location")
    if not {"pass_rate", "failure_reason"} <= set(plan.get("metrics", [])):
        issues.append("publish pass rate and failure reason metrics")
    if plan.get("alarm_below_pass_rate", 0) < 0.9:
        issues.append("alarm when the pass rate drops below at least 0.9")
    for record in plan.get("records", []):
        if decide(plan, record) != record.get("expected"):
            issues.append(f"record {record.get('id')} decision differs from expected")
    return issues


def report(plan):
    for record in plan.get("records", []):
        print(f"{record.get('id'):<8} {decide(plan, record)}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of an FM input validation pipeline.")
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
