# AWS shared core: 03-iam-and-temporary-credentials.
# Lesson: certifications/aws/lessons/03-iam-and-temporary-credentials/docs/en.md
# Reference: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
# Synthetic local fixtures only; this demo does not call AWS.

def decision(action, resource, now, expires_at, allow, deny):
    if now >= expires_at:
        return "expired session"
    request = (action, resource)
    if request in deny:
        return "explicit deny"
    return "allowed" if request in allow else "implicit deny"


if __name__ == "__main__":
    resource = "reports/synthetic.json"
    print(decision("read", resource, 20, 60, {("read", resource)}, set()))
