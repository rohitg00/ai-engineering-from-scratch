# Lab for certifications/aws/lessons/175-dea-exam-blueprint/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

WEIGHTS = (34, 26, 22, 18)


def decide(slots):
    if type(slots) is not int or slots < 0:
        raise ValueError("slots must be a nonnegative integer")
    shares = [divmod(slots * weight, 100) for weight in WEIGHTS]
    result = [floor for floor, remainder in shares]
    rank = sorted(range(len(shares)), key=lambda i: (-shares[i][1], i))
    for i in rank[:slots - sum(result)]:
        result[i] += 1
    return result


CASES = (
    ("Full practice form", [65]),
    ("Scored-item illustration", [50]),
    ("Ten RAG study slots", [10]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
