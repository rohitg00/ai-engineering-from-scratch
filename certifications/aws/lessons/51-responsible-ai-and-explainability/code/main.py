# Responsible AI, Fairness, and Explainability
# Lesson: certifications/aws/lessons/51-responsible-ai-and-explainability/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 4.
# Offline decision model; not an AWS API or service emulator.


def outcome_gap(a_success, a_total, b_success, b_total):
    return round(abs(a_success / a_total - b_success / b_total), 3) if a_total and b_total else None


def main():
    print("Absolute rate gap:", outcome_gap(90, 100, 6, 10))


if __name__ == "__main__":
    main()
