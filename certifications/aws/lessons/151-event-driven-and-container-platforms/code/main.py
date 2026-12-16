# Source: certifications/aws/lessons/151-event-driven-and-container-platforms/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def can_replay(retention_hours, lag_hours, buffer_hours):
    if any(type(value) is not int or value < 0 for value in (retention_hours, lag_hours, buffer_hours)):
        raise ValueError("inputs must be non-negative integers")
    return lag_hours + buffer_hours <= retention_hours


CASES = ((36, 24, 12), (72, 36, 12), (24, 24, 12))

SCENARIOS = ("embedding checkpoint still retained", "longer revision retention", "embedding checkpoint expired")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if can_replay(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
