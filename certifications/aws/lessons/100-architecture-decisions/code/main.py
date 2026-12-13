# Architecture Decisions: offline decision fixture.
# Lesson: certifications/aws/lessons/100-architecture-decisions/docs/en.md
# AWS reference: https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (2, True, True),
    (1, True, True),
    (3, False, True),
    (2, False, False),
    (3, True, False),
    (3, True, True),
)


def accepts(zones, resident, managed):
    return zones >= 2 and resident and managed


if __name__ == "__main__":
    print("Inspection inference — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
