# Lab for certifications/aws/lessons/182-data-lifecycle-and-warehouse-loading/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(age_days, archive_at, expire_at, hold):
    if not 0 <= archive_at < expire_at or age_days < 0:
        raise ValueError("invalid lifecycle thresholds or age")
    if hold:
        return "hold"
    if age_days >= expire_at:
        return "expire"
    if age_days >= archive_at:
        return "archive"
    return "active"


CASES = (
    ("Recent embedding snapshot", [29,30,90,False]),
    ("Embedding archive boundary", [30,30,90,False]),
    ("Embedding snapshot on hold", [120,30,90,True]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
