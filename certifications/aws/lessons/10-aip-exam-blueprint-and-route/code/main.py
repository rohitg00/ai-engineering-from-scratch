# certifications/aws/lessons/10-aip-exam-blueprint-and-route/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/certification/certified-generative-ai-developer-professional/
# Credential-free check of an AIP-C01 study plan.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "study-plan.json"

EXAM = {"code": "AIP-C01", "items": 75, "scored": 65, "unscored": 10, "minutes": 180, "passing": 750}
WEIGHTS = {
    "fm-integration-data-compliance": 31,
    "implementation-integration": 26,
    "ai-safety-security-governance": 20,
    "operational-efficiency-optimization": 12,
    "testing-validation-troubleshooting": 11,
}
WEAK = 0.6


def share(plan, domain):
    return plan["total_hours"] * WEIGHTS[domain["id"]] / 100


def validate(plan):
    issues = []
    for key, value in EXAM.items():
        if plan.get("exam", {}).get(key) != value:
            issues.append(f"exam fact {key} must be {value}")
    if not plan.get("guide_version") or not plan.get("verified"):
        issues.append("record the guide version and verification date")
    total = plan.get("total_hours")
    if isinstance(total, bool) or not isinstance(total, (int, float)) or total <= 0:
        issues.append("total_hours must be a positive number")
        return issues
    domains = plan.get("domains", [])
    ids = [d.get("id") for d in domains]
    if any(not isinstance(i, str) for i in ids) or sorted(ids) != sorted(WEIGHTS):
        issues.append("plan must cover exactly the five AIP-C01 domains")
        return issues
    if abs(sum(d.get("hours", 0) for d in domains) - total) > 0.01:
        issues.append("domain hours must add up to total_hours")
    for domain in domains:
        floor = share(plan, domain) * (1.0 if domain.get("diagnostic", 0) < WEAK else 0.75)
        if domain.get("hours", 0) + 1e-9 < floor:
            issues.append(f"{domain['id']} is below its minimum of {floor:.1f} hours")
    mocks = plan.get("mocks", [])
    if len(mocks) < 2 or any(m.get("items") != EXAM["items"] or m.get("minutes") != EXAM["minutes"] for m in mocks):
        issues.append("schedule two full-length mocks at 75 items and 180 minutes")
    return issues


def report(plan):
    for domain in plan.get("domains", []):
        if domain.get("id") in WEIGHTS:
            print(f"{domain['id']:<38} weight {WEIGHTS[domain['id']]:>2}%  hours {domain.get('hours', 0):>5.1f}  diagnostic {domain.get('diagnostic', 0):.2f}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of an AIP-C01 study plan.")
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
