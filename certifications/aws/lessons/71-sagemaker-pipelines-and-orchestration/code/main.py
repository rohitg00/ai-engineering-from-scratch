"""Decision model for certifications/aws/lessons/71-sagemaker-pipelines-and-orchestration/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/pipelines.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 1 or x > 20:
        raise ValueError("Training minutes must be between 1 and 20")
    return ((4 + x + 6 + (((4 + x - 6) ** 2) ** 0.5)) / 2) + 2


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'minutes on the critical path', "limit": 15, "accepted": value <= 15}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Orchestrate Reproducible ML Work with SageMaker Pipelines')
    parser.add_argument("input", nargs="?", type=int, default=7, choices=range(1, 21),
                        help='Training minutes', metavar="1..20")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
