# Scaling and Load Distribution: offline decision fixture.
# Lesson: certifications/aws/lessons/108-scaling-and-load-distribution/docs/en.md
# AWS reference: https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (80, 5, 100, 4),
    (81, 5, 100, 4),
    (120, 5, 100, 6),
    (120, 5, 100, 5),
    (20, 5, 120, 1),
    (100, 5, 50, 4),
)


def accepts(backlog, seconds_per_item, deadline_s, max_workers):
    items_per_worker = deadline_s // seconds_per_item
    return backlog <= max_workers * items_per_worker


if __name__ == "__main__":
    print("GPU embedding backlog — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
