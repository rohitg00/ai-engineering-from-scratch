# Database Cost Models: offline decision fixture.
# Lesson: certifications/aws/lessons/117-database-cost-models/docs/en.md
# AWS reference: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadWriteCapacityMode.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (50, 10, 3, 20, 100),
    (50, 11, 3, 20, 100),
    (75, 0, 3, 20, 100),
    (85, 0, 3, 20, 100),
    (0, 20, 3, 10, 100),
    (40, 5, 6, 31, 100),
)


def accepts(base_cost, requests, unit_cost, io_cost, ceiling):
    return base_cost + requests * unit_cost + io_cost <= ceiling


if __name__ == "__main__":
    print("Prediction metadata cost — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
