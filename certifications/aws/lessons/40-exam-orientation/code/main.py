# AI Practitioner Exam Orientation
# Lesson: certifications/aws/lessons/40-exam-orientation/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 1.
# Offline decision model; not an AWS API or service emulator.


def priority(weight, correct, attempts):
    return round(weight * (attempts - correct) / attempts, 2) if attempts else None


def main():
    print("Weighted gap:", priority(28, 4, 7))


if __name__ == "__main__":
    main()
