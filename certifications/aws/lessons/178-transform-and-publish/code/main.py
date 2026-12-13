# Lab for certifications/aws/lessons/178-transform-and-publish/docs/en.md.
# Source: https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html
# Synthetic fixtures exercise a local decision rule.
# The lab does not contact or emulate an AWS service.

def decide(readings, reject_limit):
    if type(reject_limit) is not int or reject_limit < 0:
        raise ValueError("invalid rejection budget")
    values = []
    rejects = 0
    for reading in readings:
        if type(reading) is not int or reading < 0:
            rejects += 1
        else:
            values.append(f"{reading // 1000}.{reading % 1000:03}")
    return ["hold" if rejects > reject_limit else "publish", rejects,
            [] if rejects > reject_limit else values]


CASES = (
    ("Clean latency batch", [[1250,10],0]),
    ("Missing latency sample", [[1000,None],0]),
    ("One permitted reject", [[0,-1],1]),
)


if __name__ == "__main__":
    for label, args in CASES:
        print(f"{label}: {decide(*args)}")
