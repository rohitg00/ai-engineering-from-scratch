# Relational Data Performance: offline decision fixture.
# Lesson: certifications/aws/lessons/111-relational-data-performance/docs/en.md
# AWS reference: https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (12, 50, 20, True, False),
    (12, 50, 20, True, True),
    (12, 50, 20, False, False),
    (21, 50, 20, True, False),
    (12, 8, 20, False, True),
    (11, 10, 20, True, True),
)


def accepts(write_connections, read_connections, pool_limit, replica, strict_reads):
    return write_connections + (0 if replica and not strict_reads else read_connections) <= pool_limit


if __name__ == "__main__":
    print("Prediction metadata connections — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
