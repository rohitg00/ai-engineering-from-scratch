# Source: certifications/aws/lessons/166-observability-evaluation-and-remediation/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def slo_met(completions, invalid, started, goal_percent):
    if any(type(value) is not int or value < 0 for value in (completions, invalid, started, goal_percent)):
        raise ValueError("inputs must be non-negative integers")
    return 0 <= invalid <= completions <= started and started > 0 and (completions - invalid) * 100 >= started * goal_percent


CASES = ((100, 1, 100, 99), (100, 0, 100, 99), (100, 5, 100, 99))


if __name__ == "__main__":
    for label, case in zip(("Baseline", "Alternate", "Boundary failure"), CASES):
        result = "PASS" if slo_met(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
