# Source: certifications/aws/lessons/155-storage-data-and-database-boundaries/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def meets_write_slo(requests, slow_writes, incorrect_assignments):
    if any(type(value) is not int or value < 0 for value in (requests, slow_writes, incorrect_assignments)):
        raise ValueError("inputs must be non-negative integers")
    return requests > 0 and slow_writes * 100 <= requests and incorrect_assignments == 0


CASES = ((100, 1, 0), (100, 0, 0), (100, 0, 1))

SCENARIOS = ("dataset assignments stay consistent", "all writes within latency budget", "training run uses incorrect revision")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if meets_write_slo(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
