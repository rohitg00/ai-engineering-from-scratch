# Compute Purchasing: offline decision fixture.
# Lesson: certifications/aws/lessons/116-compute-purchasing/docs/en.md
# AWS reference: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (60, 40, 100, 25, True),
    (60, 41, 100, 25, True),
    (60, 40, 100, 25, False),
    (60, 40, 100, 0, False),
    (40, 65, 100, 0, True),
    (40, 55, 100, 70, True),
)


def accepts(fixed_spend, variable_spend, ceiling, spot_fraction, interruptible):
    return fixed_spend + variable_spend <= ceiling and (spot_fraction == 0 or interruptible)


if __name__ == "__main__":
    print("Accelerator spend and interruption — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
