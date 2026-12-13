# Source: certifications/aws/lessons/157-organization-governance-and-audit/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def accept_record(retention_days, required_days, independent_archive):
    if any(type(value) is not int or value < 0 for value in (retention_days, required_days, independent_archive)):
        raise ValueError("inputs must be non-negative integers")
    return retention_days >= required_days and independent_archive == 1


CASES = ((365, 365, 1), (730, 365, 1), (90, 365, 1))

SCENARIOS = ("model audit retention met", "longer protected trail history", "model audit history expires too early")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if accept_record(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
