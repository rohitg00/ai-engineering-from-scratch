# Source: certifications/aws/lessons/164-continuity-and-failure-experiments/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain4.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def continue_drill(failed_requests, total_requests, stop_percent, alarm_live):
    if any(type(value) is not int or value < 0 for value in (failed_requests, total_requests, stop_percent, alarm_live)):
        raise ValueError("inputs must be non-negative integers")
    return 0 < total_requests and failed_requests <= total_requests and failed_requests * 100 <= total_requests * stop_percent and alarm_live == 1


CASES = ((3, 100, 3, 1), (1, 100, 3, 1), (8, 100, 3, 1))

SCENARIOS = ("prediction failures within stop budget", "fewer invalid predictions", "prediction failures trigger abort")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if continue_drill(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
