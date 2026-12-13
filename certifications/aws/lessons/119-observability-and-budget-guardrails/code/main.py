# Observability and Budget Guardrails: offline decision fixture.
# Lesson: certifications/aws/lessons/119-observability-and-budget-guardrails/docs/en.md
# AWS reference: https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (85, 100, True, True, 2),
    (101, 100, True, True, 2),
    (85, 100, False, True, 2),
    (85, 100, True, False, 2),
    (85, 100, True, True, 0),
    (100, 100, True, True, 2),
)


def accepts(projected, ceiling, alarm_received, budget_received, ttl_hours):
    return projected <= ceiling and alarm_received and budget_received and ttl_hours > 0


if __name__ == "__main__":
    print("Inference alert and budget — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
