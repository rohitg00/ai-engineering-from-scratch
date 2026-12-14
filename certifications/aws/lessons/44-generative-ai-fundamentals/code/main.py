# Tokens, Context, and Foundation Models
# Lesson: certifications/aws/lessons/44-generative-ai-fundamentals/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 2.
# Offline decision model; not an AWS API or service emulator.


def headroom(window, instructions, evidence, output):
    return window - instructions - evidence - output


def main():
    print("Remaining tokens:", headroom(8000, 500, 6000, 1000))


if __name__ == "__main__":
    main()
