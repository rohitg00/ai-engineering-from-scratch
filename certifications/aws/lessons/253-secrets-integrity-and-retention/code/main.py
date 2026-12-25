# AWS Security Specialty track: 253-secrets-integrity-and-retention.
# Lesson: certifications/aws/lessons/253-secrets-integrity-and-retention/docs/en.md
# Reference: https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html
# Reference: https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html
# Synthetic local fixtures only; this demo does not call AWS.

import re

SECRET_ARN = re.compile(r"^arn:aws(-[a-z]+)*:secretsmanager:")


def can_delete_version(version, today, principal):
    if version.get("legal_hold"):
        return False, "legal hold is on"
    if today < version.get("retain_until", 0):
        if version["mode"] == "COMPLIANCE":
            return False, "compliance mode retention has not expired"
        if principal.get("bypass_governance") and principal.get("sends_bypass_header"):
            return True, "governance retention bypassed with permission"
        return False, "governance mode retention has not expired"
    return True, "no active protection"


def object_lock_ready(bucket):
    if not bucket.get("versioning"):
        return "Object Lock requires S3 Versioning"
    return "ready"


def rotation_due(secret, today):
    if not secret.get("rotation_enabled"):
        return "rotation not configured"
    if today - secret["last_rotated_day"] > secret["rotation_days"]:
        return "rotation overdue"
    return "current"


def find_plaintext_secrets(config):
    suspicious = ("password", "secret", "token", "apikey")
    return sorted(key for key, value in config.items()
                  if any(word in key.lower() for word in suspicious) and not SECRET_ARN.match(str(value)))


if __name__ == "__main__":
    version = {"mode": "GOVERNANCE", "retain_until": 400}
    print(can_delete_version(version, 100, {"bypass_governance": True, "sends_bypass_header": True}))
    print(can_delete_version(dict(version, mode="COMPLIANCE"), 100, {"bypass_governance": True, "sends_bypass_header": True}))
    print(rotation_due({"rotation_enabled": True, "last_rotated_day": 10, "rotation_days": 30}, 60))
    print(find_plaintext_secrets({"DB_PASSWORD": "hunter2", "API_TOKEN": "arn:aws:secretsmanager:eu-west-2:111122223333:secret:api"}))
