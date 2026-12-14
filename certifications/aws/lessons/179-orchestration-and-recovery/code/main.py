# Lab for certifications/aws/lessons/179-orchestration-and-recovery/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(steps, limit):
    if type(limit) is not int or limit < 1:
        raise ValueError("attempt limit must be positive")
    for step, outcomes in steps:
        for outcome in outcomes[:limit]:
            if outcome == "ok":
                break
            if outcome != "transient":
                return [step, "stop"]
        else:
            return [step, "exhausted" if len(outcomes) >= limit else "pending"]
    return ["release", "ready"]


CASES = (
    ("Recovered corpus extraction", [[["extract",["transient","ok"]],["check",["ok"]]],2]),
    ("Corpus role denied", [[["extract",["denied"]],["check",["ok"]]],2]),
    ("Extraction retry exhausted", [[["extract",["transient","ok"]]],1]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
