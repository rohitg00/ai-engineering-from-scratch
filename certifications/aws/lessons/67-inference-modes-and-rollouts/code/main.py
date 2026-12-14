"""Decision model for certifications/aws/lessons/67-inference-modes-and-rollouts/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/deploy-model-options.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 30:
        raise ValueError("Traffic shifted in whole percent must be between 0 and 30")
    return 100 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'caller-visible canary requests', "limit": 700, "accepted": value <= 700}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Select a SageMaker AI Inference Mode and Safe Rollout')
    parser.add_argument("input", nargs="?", type=int, default=5, choices=range(0, 31),
                        help='Traffic shifted in whole percent', metavar="0..30")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
