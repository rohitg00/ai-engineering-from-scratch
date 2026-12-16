# Foundation Model Selection and RAG
# Lesson: certifications/aws/lessons/47-foundation-model-design-and-rag/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 3.
# Offline decision model; not an AWS API or service emulator.


def retrieve(records, query, allowed):
    return [name for name, text, scope in records if scope in allowed and query.casefold() in text.casefold()]


def main():
    print("Eligible evidence:", retrieve([("policy", "Return window", "staff")], "return", {"staff"}))


if __name__ == "__main__":
    main()
