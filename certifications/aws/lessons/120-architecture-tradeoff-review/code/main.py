# Architecture Trade-off Review: offline decision fixture.
# Lesson: certifications/aws/lessons/120-architecture-tradeoff-review/docs/en.md
# AWS reference: https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (2, 15, 60, 100, True),
    (1, 1, 5, 60, True),
    (2, 16, 55, 80, True),
    (2, 1, 61, 80, True),
    (3, 1, 20, 101, True),
    (2, 3, 30, 80, False),
)


def accepts(zones, loss_min, restore_min, cost, managed):
    return zones >= 2 and loss_min <= 15 and restore_min <= 60 and cost <= 100 and managed


if __name__ == "__main__":
    print("Inference design review — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
