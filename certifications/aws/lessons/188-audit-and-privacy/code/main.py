# Lab for certifications/aws/lessons/188-audit-and-privacy/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain4.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(region, allowed_regions, sensitive, masked, audit_recorded):
    if region not in allowed_regions:
        return "region not approved"
    if sensitive and not masked:
        return "require protected representation"
    if not audit_recorded:
        return "require audit evidence"
    return "allow release"


CASES = (
    ("Approved masked training copy", ["eu-west-1",["eu-west-1"],True,True,True]),
    ("Training export to blocked Region", ["us-west-2",["eu-west-1"],True,True,True]),
    ("Raw identifiers in training export", ["eu-west-1",["eu-west-1"],True,False,True]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
