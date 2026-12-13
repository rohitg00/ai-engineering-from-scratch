# Elastic Compute: offline decision fixture.
# Lesson: certifications/aws/lessons/110-elastic-compute/docs/en.md
# AWS reference: https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (12, 16, 12, 10, 2),
    (13, 16, 12, 10, 3),
    (12, 11, 12, 10, 2),
    (12, 16, 12, 9, 2),
    (12, 16, 12, 12, 0),
    (10, 16, 12, 12, 0),
)


def accepts(burst, account_free, reserved, warm, max_cold):
    return burst <= min(account_free, reserved) and max(0, burst - warm) <= max_cold


if __name__ == "__main__":
    print("RAG metadata concurrency — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
