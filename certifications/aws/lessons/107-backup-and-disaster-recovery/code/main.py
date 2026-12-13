# Backup and Disaster Recovery: offline decision fixture.
# Lesson: certifications/aws/lessons/107-backup-and-disaster-recovery/docs/en.md
# AWS reference: https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/plan-for-disaster-recovery-dr.html
# No provider calls; the inputs describe a synthetic architecture.

CASES = (
    (15, 60, 15, 60, True),
    (16, 55, 15, 60, True),
    (4, 61, 15, 60, True),
    (4, 59, 15, 60, False),
    (0, 42, 15, 60, True),
    (15, 1, 14, 60, True),
)


def accepts(loss_min, restore_min, rpo, rto, restore_verified):
    return loss_min <= rpo and restore_min <= rto and restore_verified


if __name__ == "__main__":
    print("Inference recovery drill — synthetic cases")
    for case in CASES:
        print(f"{case}: {'accept' if accepts(*case) else 'reject'}")
