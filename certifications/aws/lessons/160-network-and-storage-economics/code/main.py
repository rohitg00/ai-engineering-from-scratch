# Source: certifications/aws/lessons/160-network-and-storage-economics/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain3.html
# Synthetic inputs only; no AWS APIs or pricing.
# Run from this lesson with python3 code/main.py.


def rate_within_limit(origin_cents, cache_cents, delivered_gb, cents_per_gb):
    if any(type(value) is not int or value < 0 for value in (origin_cents, cache_cents, delivered_gb, cents_per_gb)):
        raise ValueError("inputs must be non-negative integers")
    return delivered_gb > 0 and origin_cents + cache_cents <= delivered_gb * cents_per_gb


CASES = ((1400, 400, 100, 18), (900, 400, 100, 18), (2000, 400, 100, 18))

SCENARIOS = ("model distribution meets blended budget", "cache absorbs model rollout", "cold-model traffic breaches budget")


if __name__ == "__main__":
    for label, case in zip(SCENARIOS, CASES):
        result = "PASS" if rate_within_limit(*case) else "BLOCK"
        print(f"{label}: {result} {case}")
