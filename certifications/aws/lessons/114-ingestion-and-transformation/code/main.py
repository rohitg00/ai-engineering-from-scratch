# Ingestion and Transformation: offline decision fixture.
# Lesson: certifications/aws/lessons/114-ingestion-and-transformation/docs/en.md
# AWS reference: https://docs.aws.amazon.com/streams/latest/dev/introduction.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (24, 10, 14, True),
    (24, 11, 14, True),
    (24, 10, 14, False),
    (23, 10, 14, True),
    (25, 10, 14, True),
    (12, 11, 0, True),
)


def accepts(retention_h, outage_h, catchup_h, can_replay):
    return can_replay and retention_h >= outage_h + catchup_h


if __name__ == "__main__":
    print("Inference telemetry replay — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
