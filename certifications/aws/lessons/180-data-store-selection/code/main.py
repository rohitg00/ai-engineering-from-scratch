# Lab for certifications/aws/lessons/180-data-store-selection/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

FIT = {
    "key": "DynamoDB",
    "relational": "RDS or Aurora",
    "warehouse": "Redshift",
    "object-sql": "S3 and Athena",
}


def decide(patterns):
    requested = set(patterns)
    if not requested or not requested <= FIT.keys():
        return "clarify"
    if len(requested) > 1:
        return "compare a combined design"
    return FIT[next(iter(requested))]


CASES = (
    ("Online feature lookup", [["key"]]),
    ("Model registry transaction", [["relational"]]),
    ("Ad hoc inference-log SQL", [["object-sql"]]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
