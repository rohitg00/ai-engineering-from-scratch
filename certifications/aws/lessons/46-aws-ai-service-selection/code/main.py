# Choose an AWS AI Service
# Lesson: certifications/aws/lessons/46-aws-ai-service-selection/docs/en.md
# Scope: AWS Certified AI Practitioner exam guide, domain 2.
# Offline decision model; not an AWS API or service emulator.


def service(task):
    return {
        "extract document fields": "Textract",
        "transcribe audio": "Transcribe",
        "analyze sentiment": "Comprehend",
        "custom FM app": "Bedrock",
        "train custom ML": "SageMaker AI",
        "managed AI workspace": "Quick",
    }[task]


def main():
    print("Service fit:", service("extract document fields"))


if __name__ == "__main__":
    main()
