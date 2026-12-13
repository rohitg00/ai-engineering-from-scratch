# AWS shared core: 04-cost-guardrails.
# Lesson: certifications/aws/lessons/04-cost-guardrails/docs/en.md
# Reference: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
# Synthetic local fixtures only; this demo does not call AWS.

def spend_plan(requests, unit_cents, spent_cents, ceiling_cents):
    if min(requests, unit_cents, spent_cents, ceiling_cents) < 0:
        raise ValueError("cost inputs must be non-negative")
    estimate = spent_cents + requests * unit_cents
    return estimate, estimate <= ceiling_cents


if __name__ == "__main__":
    estimate, allowed = spend_plan(15, 2, 10, 50)
    print(f"{estimate} synthetic cents; run approved: {allowed}")
