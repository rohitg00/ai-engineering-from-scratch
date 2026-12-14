# AWS shared core: 01-aws-service-glossary.
# Lesson: certifications/aws/lessons/01-aws-service-glossary/docs/en.md
# Reference: https://docs.aws.amazon.com/aws-certification/latest/examguides/Welcome.html
# Synthetic local fixtures only; this demo does not call AWS.

SERVICES = {
    "object storage": "Amazon S3",
    "event-driven short compute": "AWS Lambda",
    "run container tasks": "Amazon ECS",
    "operational metrics": "Amazon CloudWatch",
    "audit API activity": "AWS CloudTrail",
    "managed model inference": "Amazon Bedrock",
}


def service_fit(requirements):
    return {need: SERVICES.get(need, "research required") for need in requirements}


if __name__ == "__main__":
    print(service_fit(["object storage", "audit API activity"]))
