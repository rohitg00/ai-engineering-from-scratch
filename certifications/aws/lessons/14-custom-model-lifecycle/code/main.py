# certifications/aws/lessons/14-custom-model-lifecycle/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html
# Credential-free check of a customized model lifecycle record.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "model-lifecycle.json"

from datetime import date

LINEAGE = {"base_model", "adapter_uri", "adapter_sha256", "dataset_version", "eval_report"}


def validate(plan):
    issues = []
    justification = plan.get("justification", {})
    if not all(justification.get(k) for k in ("prompting_result", "retrieval_result")):
        issues.append("show prompting and retrieval results before customizing")
    if justification.get("goal") == "fresh-facts":
        issues.append("use retrieval, not fine-tuning, for facts that change")
    for version in plan.get("versions", []):
        name = version.get("version")
        missing = LINEAGE - {k for k, v in version.items() if v}
        if missing:
            issues.append(f"version {name} is missing lineage {sorted(missing)}")
        if not version.get("dataset_pii_reviewed"):
            issues.append(f"version {name} training data has no PII review")
    gate = plan.get("gate", {})
    candidate = next((v for v in plan.get("versions", []) if v.get("version") == plan.get("candidate")), {})
    production = next((v for v in plan.get("versions", []) if v.get("version") == plan.get("previous_version")), {})
    baseline = production.get("eval_score", 1)
    if gate.get("baseline_score") != baseline:
        issues.append("gate baseline must equal the production version's score")
    if not candidate:
        issues.append(f"candidate {plan.get('candidate')} is not a registered version")
    elif candidate.get("eval_score", 0) + gate.get("tolerance", 0) < baseline:
        issues.append("candidate regresses against the production baseline")
    rollout = plan.get("rollout", {})
    if rollout.get("strategy") not in {"canary", "linear"} or not rollout.get("alarms"):
        issues.append("roll out gradually with alarms")
    if plan.get("previous_version") not in {v.get("version") for v in plan.get("versions", [])}:
        issues.append("keep the previous version registered for rollback")
    retire = plan.get("base_model_retirement")
    if not retire or not plan.get("migration_owner"):
        issues.append("record the base model retirement date and a migration owner")
    elif not plan.get("as_of"):
        issues.append("record the as_of date for the retirement check")
    elif date.fromisoformat(retire) <= date.fromisoformat(plan["as_of"]):
        issues.append("base model is already retired")
    return issues


def report(plan):
    for version in plan.get("versions", []):
        print(f"{version.get('version')}: score {version.get('eval_score')} status {version.get('approval')}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a customized model lifecycle record.")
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
