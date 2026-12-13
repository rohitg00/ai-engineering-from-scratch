# Prompt Design and Versioning
# Lesson: certifications/aws/lessons/48-prompt-engineering/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 3.
# Offline decision model; not an AWS API or service emulator.


def valid_fields(required, actual):
    return set(required) == set(actual) and all(isinstance(value, str) and value.strip() for value in actual.values())


def main():
    print("Accept output:", valid_fields(["status"], {"status": "open"}))


if __name__ == "__main__":
    main()
