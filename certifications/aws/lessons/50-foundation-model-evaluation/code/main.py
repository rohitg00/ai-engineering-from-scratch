# Evaluate Foundation Model Applications
# Lesson: certifications/aws/lessons/50-foundation-model-evaluation/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 3.
# Offline decision model; not an AWS API or service emulator.


def release(passed, total, critical_misses, floor):
    return total > 0 and critical_misses == 0 and passed / total >= floor


def main():
    print("Release gate:", release(95, 100, 0, 0.95))


if __name__ == "__main__":
    main()
