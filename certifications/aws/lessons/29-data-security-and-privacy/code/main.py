# certifications/aws/lessons/29-data-security-and-privacy/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
# Credential-free check of a GenAI data protection plan.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "data-protection-plan.json"

SENSITIVE = {"confidential", "pii"}


def validate(plan):
    issues = []
    regions = set(plan.get("approved_regions", []))
    sources = {s.get("name"): s for s in plan.get("stores", [])}

    def has_pii(store, seen=()):
        if store.get("may_contain_pii") or store.get("classification") == "pii":
            return True
        parent = sources.get(store.get("derived_from"))
        if parent is None or parent.get("name") in seen or parent.get("pii_handling") == "redact-before-store":
            return False
        return has_pii(parent, seen + (store.get("name"),))

    for store in plan.get("stores", []):
        name = store.get("name")
        parent = sources.get(store.get("derived_from"))
        sensitive = store.get("classification") in SENSITIVE
        if sensitive and store.get("kms_key") != "customer-managed":
            issues.append(f"{name} needs a customer managed KMS key")
        if sensitive and (len(store.get("readers", [])) > 3 or "*" in store.get("readers", [])):
            issues.append(f"{name} readers must be narrow")
        if has_pii(store) and store.get("pii_handling") not in {"redact-before-store", "guardrail-mask", "restricted"}:
            issues.append(f"{name} needs PII handling")
        days = store.get("retention_days")
        if isinstance(days, bool) or not isinstance(days, int) or days < 1:
            issues.append(f"{name} needs a retention period")
        if store.get("region") not in regions:
            issues.append(f"{name} is outside approved Regions")
    for store in plan.get("stores", []):
        parent = sources.get(store.get("derived_from"))
        if store.get("derived_from") and parent is None:
            issues.append(f"{store.get('name')} derives from unknown store {store.get('derived_from')}")
        if parent and parent.get("classification") in SENSITIVE and store.get("classification") not in SENSITIVE:
            issues.append(f"{store.get('name')} must inherit the classification of {parent.get('name')}")
    if not plan.get("macie_scans_sources"):
        issues.append("scan source buckets with Macie")
    return issues


def report(plan):
    for store in plan.get("stores", []):
        print(f"{str(store.get('name')):<18} {str(store.get('classification')):<12} retention {store.get('retention_days')} days")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a GenAI data protection plan.")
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
