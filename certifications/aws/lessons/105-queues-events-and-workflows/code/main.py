# Queues, Events, and Workflows: offline decision fixture.
# Lesson: certifications/aws/lessons/105-queues-events-and-workflows/docs/en.md
# AWS reference: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (61, 60, True, True),
    (60, 60, True, True),
    (30, 60, True, True),
    (61, 60, False, True),
    (61, 60, True, False),
    (120, 60, True, True),
)


def accepts(visibility_s, processing_s, idempotent, delete_after_write):
    return visibility_s > processing_s and idempotent and delete_after_write


if __name__ == "__main__":
    print("Embedding ingestion — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
