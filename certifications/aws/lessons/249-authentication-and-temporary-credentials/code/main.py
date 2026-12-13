# AWS Security Specialty track: 249-authentication-and-temporary-credentials.
# Lesson: certifications/aws/lessons/249-authentication-and-temporary-credentials/docs/en.md
# Reference: https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html
# Reference: https://docs.aws.amazon.com/rolesanywhere/latest/userguide/introduction.html
# Synthetic local fixtures only; this demo does not call AWS.

MECHANISMS = {
    "workforce user": "IAM Identity Center with an external identity provider and MFA",
    "customer app user": "Amazon Cognito user pool",
    "workload on aws": "IAM role through an instance profile or execution role",
    "workload outside aws": "IAM Roles Anywhere with an X.509 certificate",
    "third-party account": "cross-account role with an external ID condition",
    "one-time object download": "S3 presigned URL with a short expiry",
}


def choose_mechanism(actor):
    return MECHANISMS.get(actor, "unknown actor; do not issue long-lived keys")


def trust_allows(trust, caller_account, external_id=None, mfa=False):
    if caller_account not in trust["principals"]:
        return False, "caller account not trusted"
    if trust.get("external_id") and external_id != trust["external_id"]:
        return False, "external ID missing or wrong"
    if trust.get("require_mfa") and not mfa:
        return False, "MFA required by trust policy"
    return True, "assume role allowed"


def long_lived_key_findings(keys, today, max_age_days=90):
    findings = []
    for key in keys:
        if today - key["created_day"] > max_age_days:
            findings.append(f"{key['id']} older than {max_age_days} days")
        if key.get("used_by") == "workload on aws":
            findings.append(f"{key['id']} should be replaced by a role")
    return findings


if __name__ == "__main__":
    print(choose_mechanism("workload outside aws"))
    trust = {"principals": {"999988887777"}, "external_id": "tenant-42"}
    print(trust_allows(trust, "999988887777"))
    print(trust_allows(trust, "999988887777", external_id="tenant-42"))
