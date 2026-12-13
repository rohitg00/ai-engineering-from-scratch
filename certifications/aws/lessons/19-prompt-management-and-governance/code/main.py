# certifications/aws/lessons/19-prompt-management-and-governance/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-management.html
# Credential-free check of a governed prompt registry.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "prompt-registry.json"

import re

SECTIONS = ("role", "task", "output_format")


def variables(text):
    return set(re.findall(r"{{\s*([0-9A-Za-z][0-9A-Za-z_-]*)\s*}}", text))


def validate(plan):
    issues = []
    for template in plan.get("templates", []):
        name = template.get("id")
        body = " ".join(template.get(section, "") for section in SECTIONS + ("context",))
        if not all(template.get(section) for section in SECTIONS):
            issues.append(f"{name} needs role, task, and output_format sections")
        if variables(body) != set(template.get("variables", [])):
            issues.append(f"{name} declared variables do not match the template")
        if not template.get("guardrail_id"):
            issues.append(f"{name} must link a guardrail")
        versions = {v.get("version"): v for v in template.get("versions", [])}
        pinned = template.get("production_version")
        if not isinstance(pinned, str) or not pinned.isdigit() or pinned not in versions:
            issues.append(f"{name} production must pin a numbered version")
        elif not versions[pinned].get("approved_by") or not versions[pinned].get("regression_passed"):
            issues.append(f"{name} version {pinned} lacks approval or a passing regression run")
        if len(template.get("regression_cases", [])) < 3:
            issues.append(f"{name} needs at least 3 regression cases")
    audit = plan.get("audit", {})
    if not audit.get("cloudtrail") or "prompt_version" not in audit.get("log_fields", []):
        issues.append("enable CloudTrail and log the prompt version per request")
    return issues


def report(plan):
    for template in plan.get("templates", []):
        print(f"{template.get('id')}: production v{template.get('production_version')} vars {sorted(template.get('variables', []))}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a governed prompt registry.")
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
