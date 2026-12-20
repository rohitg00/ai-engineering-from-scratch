# AWS shared core: 05-teardown-and-evidence.
# Lesson: certifications/aws/lessons/05-teardown-and-evidence/docs/en.md
# Reference: https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/what-is-billing.html
# Synthetic local fixtures only; this demo does not call AWS.

def closeout(created, state):
    return {
        resource: state.get(resource, "missing evidence")
        for resource in sorted(created)
        if state.get(resource) != "verified absent"
    }


if __name__ == "__main__":
    created = {"job", "logs", "fixture"}
    print(closeout(created, {"job": "verified absent", "fixture": "retained by policy"}))
