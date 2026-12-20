# certifications/aws/lessons/10-aip-exam-blueprint-and-route/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/certification/certified-generative-ai-developer-professional/
# Credential-free check of an AIP-C01 study plan.
import argparse
import json
import math
import sys
from datetime import date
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


def num(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def iso_date(value):
    try:
        date.fromisoformat(value)
    except (TypeError, ValueError):
        return False
    return True


def share(plan, domain):
    return plan["total_hours"] * WEIGHTS[domain["id"]] / 100


def validate(plan):
    issues = []
    exam = plan.get("exam") if isinstance(plan.get("exam"), dict) else {}
    for key, value in EXAM.items():
        if exam.get(key) != value:
            issues.append(f"exam fact {key} must be {value}")
    version = plan.get("guide_version")
    if not isinstance(version, str) or not version.strip() or not iso_date(plan.get("verified")):
        issues.append("record the guide version and verification date")
    total = plan.get("total_hours")
    if not num(total) or total <= 0:
        issues.append("total_hours must be a positive number")
        return issues
    domains = plan.get("domains", [])
    if not isinstance(domains, list) or not all(isinstance(d, dict) for d in domains):
        issues.append("plan must cover exactly the five AIP-C01 domains")
        return issues
    ids = [d.get("id") for d in domains]
    if any(not isinstance(i, str) for i in ids) or sorted(ids) != sorted(WEIGHTS):
        issues.append("plan must cover exactly the five AIP-C01 domains")
        return issues
    bad = [d["id"] for d in domains if not num(d.get("hours")) or d["hours"] < 0 or not num(d.get("diagnostic")) or not 0 <= d["diagnostic"] <= 1]
    if bad:
        issues.append(f"domains {bad} need nonnegative hours and a diagnostic score from 0 to 1")
        return issues
    if abs(sum(d["hours"] for d in domains) - total) > 0.01:
        issues.append("domain hours must add up to total_hours")
    for domain in domains:
        floor = share(plan, domain) * (1.0 if domain["diagnostic"] < WEAK else 0.75)
        if domain["hours"] + 1e-9 < floor:
            issues.append(f"{domain['id']} is below its minimum of {floor:.1f} hours")
    mocks = plan.get("mocks", [])
    if not isinstance(mocks, list) or not all(isinstance(m, dict) for m in mocks) or sorted(str(m.get("id")) for m in mocks) != ["mock-01", "mock-02"] or any(m.get("items") != EXAM["items"] or m.get("minutes") != EXAM["minutes"] for m in mocks):
        issues.append("schedule two full-length mocks at 75 items and 180 minutes")
    return issues


def report(plan):
    if validate(plan):
        print("domain table skipped until the plan validates")
        return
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
