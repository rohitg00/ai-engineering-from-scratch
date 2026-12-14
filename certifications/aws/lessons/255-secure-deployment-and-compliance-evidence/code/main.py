# AWS Security Specialty track: 255-secure-deployment-and-compliance-evidence.
# Lesson: certifications/aws/lessons/255-secure-deployment-and-compliance-evidence/docs/en.md
# Reference: https://docs.aws.amazon.com/cfn-guard/latest/ug/what-is-guard.html
# Reference: https://docs.aws.amazon.com/config/latest/developerguide/conformance-packs.html
# Synthetic local fixtures only; this demo does not call AWS.

REQUIRED_TAGS = ("owner", "environment", "data-classification")


def template_violations(resources):
    violations = []
    for name, resource in sorted(resources.items()):
        kind, props = resource["type"], resource.get("properties", {})
        if kind == "bucket" and not props.get("block_public_access"):
            violations.append(f"{name}: public access block missing")
        if kind == "bucket" and not props.get("encryption"):
            violations.append(f"{name}: default encryption missing")
        if kind == "security_group" and "0.0.0.0/0:22" in props.get("ingress", []):
            violations.append(f"{name}: SSH open to the internet")
        missing = [tag for tag in REQUIRED_TAGS if tag not in props.get("tags", {})]
        if missing:
            violations.append(f"{name}: missing tags {', '.join(missing)}")
    return violations


def deploy_decision(violations, approved_exceptions):
    blocking = [item for item in violations if item not in approved_exceptions]
    return ("blocked", blocking) if blocking else ("deploy", [])


def compliance_summary(evaluations):
    summary = {}
    for rule, status in evaluations:
        summary.setdefault(rule, {"COMPLIANT": 0, "NON_COMPLIANT": 0})[status] += 1
    return summary


def stale_evidence(evidence, today, max_age_days):
    return sorted(item["control"] for item in evidence if today - item["collected_day"] > max_age_days)


if __name__ == "__main__":
    template = {
        "ReportsBucket": {"type": "bucket", "properties": {"encryption": "aws:kms",
                          "tags": {"owner": "data", "environment": "prod", "data-classification": "confidential"}}},
        "AdminSg": {"type": "security_group", "properties": {"ingress": ["0.0.0.0/0:22"], "tags": {"owner": "ops"}}},
    }
    found = template_violations(template)
    for item in found:
        print("violation:", item)
    print(deploy_decision(found, set())[0])
    print(compliance_summary([("s3-encryption", "COMPLIANT"), ("s3-encryption", "NON_COMPLIANT")]))
