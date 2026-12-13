# Source: certifications/aws/lessons/153-agentcore-and-human-approval/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain2.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def authorize(ttl_minutes, approved_cents, proposed_cents, prior_executions):
    if any(type(value) is not int or value < 0 for value in (ttl_minutes, approved_cents, proposed_cents, prior_executions)):
        raise ValueError("inputs must be non-negative integers")
    return ttl_minutes > 0 and approved_cents == proposed_cents and prior_executions == 0


CASES = ((5, 1200, 1200, 0), (15, 1200, 1200, 0), (0, 1200, 1200, 0))


if __name__ == "__main__":
    for label, case in zip(("Baseline", "Alternate", "Boundary failure"), CASES):
        result = "PASS" if authorize(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
