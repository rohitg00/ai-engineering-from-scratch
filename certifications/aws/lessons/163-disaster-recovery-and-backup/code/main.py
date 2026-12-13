# Source: certifications/aws/lessons/163-disaster-recovery-and-backup/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain4.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def recovery_passes(detect_minutes, restore_minutes, validate_minutes, lost_minutes, rto, rpo):
    if any(type(value) is not int or value < 0 for value in (detect_minutes, restore_minutes, validate_minutes, lost_minutes, rto, rpo)):
        raise ValueError("inputs must be non-negative integers")
    return detect_minutes + restore_minutes + validate_minutes <= rto and lost_minutes <= rpo


CASES = ((6, 28, 6, 10, 40, 10), (6, 20, 6, 3, 40, 10), (8, 46, 8, 4, 40, 10))

SCENARIOS = ("cited retrieval restored in time", "warm vector recovery", "vector restore exceeds RTO")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if recovery_passes(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
