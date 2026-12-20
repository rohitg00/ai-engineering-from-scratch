# AWS Security Specialty track: 250-authorization-and-policy-evaluation.
# Lesson: certifications/aws/lessons/250-authorization-and-policy-evaluation/docs/en.md
# Reference: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html
# Reference: https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html
# Synthetic local fixtures only; this demo does not call AWS.

GUARDRAILS = ("scp", "rcp", "boundary", "session")


def evaluate(request, policies):
    action = request["action"]
    for layer in ("identity", "resource") + GUARDRAILS:
        if action in policies.get(layer, {}).get("deny", set()):
            return f"explicit deny in {layer}"
    for layer in GUARDRAILS:
        if layer in policies and action not in policies[layer].get("allow", set()):
            return f"not allowed by {layer}"
    identity = action in policies.get("identity", {}).get("allow", set())
    resource = action in policies.get("resource", {}).get("allow", set())
    if request.get("cross_account"):
        if identity and resource:
            return "allowed"
        return "cross-account needs both identity and resource allow"
    return "allowed" if identity or resource else "implicit deny"


def abac_allows(principal_tags, resource_tags, key):
    value = principal_tags.get(key)
    return value is not None and value == resource_tags.get(key)


def external_access(resource_policies, org_accounts):
    findings = []
    for name, principals in sorted(resource_policies.items()):
        outside = sorted(p for p in principals if p == "*" or p not in org_accounts)
        if outside:
            findings.append((name, outside))
    return findings


if __name__ == "__main__":
    policies = {
        "identity": {"allow": {"s3:GetObject", "s3:PutObject"}},
        "boundary": {"allow": {"s3:GetObject"}},
    }
    print(evaluate({"action": "s3:PutObject"}, policies))
    print(evaluate({"action": "s3:GetObject", "cross_account": True}, policies))
    print(abac_allows({"project": "atlas"}, {"project": "atlas"}, "project"))
    print(external_access({"reports-bucket": {"111122223333", "*"}}, {"111122223333"}))
