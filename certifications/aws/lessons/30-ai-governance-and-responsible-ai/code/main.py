# certifications/aws/lessons/30-ai-governance-and-responsible-ai/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/ai/responsible-ai/resources/
# Credential-free release gate for a GenAI governance record.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "governance-record.json"

LINEAGE = {"model_id", "prompt_version", "guardrail_version", "data_sources"}


def validate(plan):
    issues = []
    doc = plan.get("documentation", {})
    for field in ("intended_use", "out_of_scope", "limitations", "owner"):
        if not doc.get(field):
            issues.append(f"documentation needs {field}")
    lineage = plan.get("lineage", {})
    if any(not lineage.get(k) or (isinstance(lineage.get(k), str) and not lineage[k].strip()) for k in LINEAGE):
        issues.append(f"lineage must record {sorted(LINEAGE)}")
    sources = lineage.get("data_sources")
    if not isinstance(sources, list) or not sources or not all(isinstance(s, str) and s.strip() for s in sources):
        issues.append("lineage data_sources must list nonblank source identifiers")
    evaluation = plan.get("evaluation", {})
    threshold = evaluation.get("threshold", 1)
    if evaluation.get("overall", 0) < threshold:
        issues.append("overall evaluation is below threshold")
    for group, score in evaluation.get("slices", {}).items():
        if score < threshold - evaluation.get("max_gap", 0):
            issues.append(f"fairness slice {group} is below the allowed gap")
    if len(evaluation.get("slices", {})) < 2:
        issues.append("evaluate at least two fairness slices")
    transparency = plan.get("transparency", {})
    if not transparency.get("ai_disclosure") or not transparency.get("citations"):
        issues.append("disclose AI use and show citations")
    if not transparency.get("appeal_path"):
        issues.append("give users a way to correct or appeal")
    audit = plan.get("audit", {})
    if not audit.get("cloudtrail") or not audit.get("config_rules"):
        issues.append("enable CloudTrail and Config rules")
    if not plan.get("approval", {}).get("approved_by") or not plan.get("approval", {}).get("rollback_plan"):
        issues.append("record the approver and rollback plan")
    return issues


def report(plan):
    for group, score in plan.get("evaluation", {}).get("slices", {}).items():
        print(f"slice {group:<12} {score:.2f}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free release gate for a GenAI governance record.")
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
