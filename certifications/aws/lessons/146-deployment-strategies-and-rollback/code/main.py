# AWS Developer Associate (DVA-C03): 146-deployment-strategies-and-rollback.
# Lesson: certifications/aws/lessons/146-deployment-strategies-and-rollback/docs/en.md
# Reference: https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html
# Synthetic local fixtures only; this demo does not call AWS.

import re

CANARY = re.compile(r"^(?:Lambda|ECS)Canary(\d+)Percent(\d+)Minutes$")
LINEAR = re.compile(r"^(?:Lambda|ECS)Linear(\d+)PercentEvery(\d+)Minutes?$")


def schedule(name):
    name = name.replace("CodeDeployDefault.", "")
    if name in ("LambdaAllAtOnce", "ECSAllAtOnce"):
        return [(0, 100)]
    match = CANARY.match(name)
    if match:
        first, wait = int(match.group(1)), int(match.group(2))
        return [(0, first), (wait, 100)]
    match = LINEAR.match(name)
    if match:
        step, every = int(match.group(1)), int(match.group(2))
        if step <= 0:
            raise ValueError("linear increment must be above 0 percent")
        steps = []
        percent, minute = step, 0
        while percent < 100:
            steps.append((minute, percent))
            percent += step
            minute += every
        steps.append((minute, 100))
        return steps
    raise ValueError(f"unknown deployment configuration {name}")


def evaluate(steps, alarm_minute=None):
    exposure = 0
    for minute, percent in steps:
        if alarm_minute is not None and minute > alarm_minute:
            return f"rolled back at {exposure}%"
        exposure = percent
    if alarm_minute is not None and alarm_minute <= steps[-1][0]:
        return f"rolled back at {exposure}%"
    return "completed"


def choose_strategy(need):
    if need.get("instant_switch_back"):
        return "blue/green"
    if need.get("small_share_first"):
        return "canary"
    if need.get("gradual_steps"):
        return "linear"
    return "rolling"


if __name__ == "__main__":
    names = ["LambdaCanary10Percent5Minutes", "LambdaLinear10PercentEvery1Minute", "LambdaAllAtOnce"]
    for name in names:
        steps = schedule(name)
        print(name, steps, evaluate(steps, alarm_minute=3))
    releases = {
        "new model behind the answer function": {"small_share_first": True},
        "prompt rewrite checked at each step": {"gradual_steps": True},
        "GPU reranker fleet with instant switch-back": {"instant_switch_back": True},
        "embedding workers in batches": {},
    }
    for release, need in releases.items():
        print(f"{release}: {choose_strategy(need)}")
