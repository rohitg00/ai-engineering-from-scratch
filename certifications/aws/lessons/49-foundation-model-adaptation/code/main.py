# Training and Adapting Foundation Models
# Lesson: certifications/aws/lessons/49-foundation-model-adaptation/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 3.
# Offline decision model; not an AWS API or service emulator.


def adapt(fresh_facts, behavior_gap, approved_examples, domain_corpus):
    return "retrieval" if fresh_facts else "fine-tuning pilot" if behavior_gap and approved_examples else "continued pretraining study" if domain_corpus and not behavior_gap else "prompt first"


def main():
    print("First experiment:", adapt(True, True, True, True))


if __name__ == "__main__":
    main()
