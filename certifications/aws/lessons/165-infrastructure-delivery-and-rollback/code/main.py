# Source: certifications/aws/lessons/165-infrastructure-delivery-and-rollback/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def promote_artifact(errors, requests, max_percent, same_artifact, signed):
    if any(type(value) is not int or value < 0 for value in (errors, requests, max_percent, same_artifact, signed)):
        raise ValueError("inputs must be non-negative integers")
    return 0 < requests and errors <= requests and errors * 100 <= requests * max_percent and same_artifact == 1 and signed == 1


CASES = ((2, 100, 2, 1, 1), (1, 100, 2, 1, 1), (5, 100, 2, 1, 1))

SCENARIOS = ("approved bundle and quality canary pass", "lower canary failure rate", "model canary exceeds failure ceiling")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if promote_artifact(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
