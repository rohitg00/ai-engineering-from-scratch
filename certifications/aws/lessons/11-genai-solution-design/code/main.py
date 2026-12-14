# certifications/aws/lessons/11-genai-solution-design/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html
# Credential-free check of a GenAI design record.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "design-record.json"

PILLARS = {"operational-excellence", "security", "reliability", "performance-efficiency", "cost-optimization", "sustainability"}


def validate(plan):
    issues = []
    decisions = {d.get("constraint"): d for d in plan.get("decisions", [])}
    for constraint in plan.get("constraints", []):
        decision = decisions.get(constraint.get("id"))
        if not decision or not decision.get("choice") or not decision.get("evidence"):
            issues.append(f"constraint {constraint.get('id')} has no decision with evidence")
    for constraint_id in decisions:
        if constraint_id not in {c.get("id") for c in plan.get("constraints", [])}:
            issues.append(f"decision {constraint_id} does not trace to a constraint")
    if plan.get("data_classification") == "confidential" and not plan.get("private_connectivity"):
        issues.append("confidential data requires private connectivity to Bedrock")
    allowed = set(plan.get("allowed_regions", []))
    if not allowed or any(region not in allowed for region in plan.get("deployment_regions", [])):
        issues.append("deployment regions must stay inside the residency allowlist")
    poc = plan.get("proof_of_concept", {})
    if not poc.get("baseline") or isinstance(poc.get("threshold"), bool) or not isinstance(poc.get("threshold"), (int, float)) or not abs(poc.get("threshold")) < float("inf") or isinstance(poc.get("eval_set_size"), bool) or not isinstance(poc.get("eval_set_size"), int) or poc["eval_set_size"] < 30:
        issues.append("proof of concept needs a baseline, a threshold, and at least 30 fixed examples")
    if len({m for m in poc.get("models", []) if isinstance(m, str) and m.strip()}) < 2:
        issues.append("compare at least two candidate models in the proof of concept")
    review = plan.get("lens_review", {})
    if set(review) != PILLARS or not all(isinstance(v, str) and v.strip() for v in review.values()):
        issues.append("lens review must record all six pillars")
    return issues


def report(plan):
    for decision in plan.get("decisions", []):
        print(f"{str(decision.get('constraint')):<16} -> {decision.get('choice')}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a GenAI design record.")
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
