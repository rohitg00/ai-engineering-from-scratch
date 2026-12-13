# GenAI Capabilities, Limits, and Business Value
# Lesson: certifications/aws/lessons/45-genai-value-and-limits/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 2.
# Offline decision model; not an AWS API or service emulator.


def minutes_saved(manual, drafting, review, rework):
    return manual - drafting - review - rework


def main():
    print("Minutes saved:", minutes_saved(30, 5, 10, 3))


if __name__ == "__main__":
    main()
