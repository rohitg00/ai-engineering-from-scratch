# Lab for certifications/aws/lessons/187-data-access-and-encryption/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(authenticated, denied, object_read, catalog_read, decrypt):
    if not authenticated:
        return "authenticate"
    if denied:
        return "explicit deny"
    for grant, reason in ((object_read, "object"), (catalog_read, "catalog"), (decrypt, "key")):
        if not grant:
            return f"missing {reason} grant"
    return "allow"


CASES = (
    ("Curated data reader", [True,False,True,True,True]),
    ("Encrypted object, no key grant", [True,False,True,True,False]),
    ("Explicit denial on a granted path", [True,True,True,True,True]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
