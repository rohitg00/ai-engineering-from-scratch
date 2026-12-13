# Data, Labels, and Learning Paradigms
# Lesson: certifications/aws/lessons/42-ml-data-and-learning/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 1.
# Offline decision model; not an AWS API or service emulator.


def leaked_entities(train_ids, test_ids):
    return sorted(set(train_ids) & set(test_ids))


def main():
    print("Leaked entities:", leaked_entities(["a", "b"], ["c"]))


if __name__ == "__main__":
    main()
