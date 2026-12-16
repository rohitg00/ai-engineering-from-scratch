# Lab for certifications/aws/lessons/181-catalog-and-partitions/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(partition_bytes, dates):
    selected = set(partition_bytes) if dates is None else set(dates) & partition_bytes.keys()
    return [sorted(selected), sum(partition_bytes[date] for date in selected)]


CASES = (
    ("One inference date", [{"mon":120,"tue":90},["tue"]]),
    ("All inference dates", [{"mon":120,"tue":90},None]),
    ("Unregistered log date", [{"mon":120},["wed"]]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
