# Source: certifications/aws/lessons/159-compute-and-inference-unit-economics/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain3.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def fits_budget(attempt_spend, retry_spend, completions, unit_ceiling):
    if any(type(value) is not int or value < 0 for value in (attempt_spend, retry_spend, completions, unit_ceiling)):
        raise ValueError("inputs must be non-negative integers")
    return completions > 0 and attempt_spend + retry_spend <= completions * unit_ceiling


CASES = ((3200, 800, 100, 40), (2800, 300, 100, 40), (3200, 2000, 100, 40))

SCENARIOS = ("quality-passing baseline", "batching reduces forecast cost", "accelerator retries breach cost ceiling")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if fits_budget(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
