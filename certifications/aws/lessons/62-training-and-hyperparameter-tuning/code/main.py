"""Decision model for certifications/aws/lessons/62-training-and-hyperparameter-tuning/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/automatic-model-tuning.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 1 or x > 24:
        raise ValueError("Number of trials must be between 1 and 24")
    return 3 * ((x + 3) - (x + 3) % 4) / 4


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'minutes until study completes', "limit": 12, "accepted": value <= 12}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Train and Tune a Model with Measurable Objectives')
    parser.add_argument("input", nargs="?", type=int, default=10, choices=range(1, 25),
                        help='Number of trials', metavar="1..24")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
