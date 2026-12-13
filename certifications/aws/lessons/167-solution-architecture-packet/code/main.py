# Source: certifications/aws/lessons/167-solution-architecture-packet/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def approve_packet(architecture, security, cost, continuity, operations):
    if any(type(value) is not int or value < 0 for value in (architecture, security, cost, continuity, operations)):
        raise ValueError("inputs must be non-negative integers")
    return all(gate == 1 for gate in (architecture, security, cost, continuity, operations))


CASES = ((1, 1, 1, 1, 1), (1, 1, 1, 1, 1), (1, 0, 0, 1, 0))


if __name__ == "__main__":
    for label, case in zip(("Baseline", "Alternate", "Boundary failure"), CASES):
        result = "PASS" if approve_packet(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
