# Storage Access Patterns: offline decision fixture.
# Lesson: certifications/aws/lessons/109-storage-access-patterns/docs/en.md
# AWS reference: https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (1, 4194304, 64, 100, 256),
    (1, 4194304, 65, 100, 256),
    (1, 4096, 101, 100, 256),
    (2, 4194304, 100, 100, 256),
    (1, 2097152, 128, 128, 256),
    (2, 4194304, 200, 100, 256),
)


def accepts(horizon_s, bytes_per_io, operations, limit_iops, limit_mib_s):
    return operations <= limit_iops * horizon_s and operations * bytes_per_io <= limit_mib_s * 1048576 * horizon_s


if __name__ == "__main__":
    print("Model and vector-index I/O — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
