# Choose AI and ML for a Business Task
# Lesson: certifications/aws/lessons/41-ai-ml-use-cases/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 1.
# Offline decision model; not an AWS API or service emulator.


def approach(rule_sufficient, output, labels):
    return "rules" if rule_sufficient else {"category": "classification" if labels else "collect labels", "number": "regression", "groups": "clustering", "draft": "generation"}[output]


def main():
    print("Approach:", approach(True, "category", True))


if __name__ == "__main__":
    main()
