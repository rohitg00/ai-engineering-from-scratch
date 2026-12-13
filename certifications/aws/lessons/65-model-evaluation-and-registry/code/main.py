"""Decision model for certifications/aws/lessons/65-model-evaluation-and-registry/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 16:
        raise ValueError("Missed defects must be between 0 and 16")
    return 8 + 5 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'review-weighted cost units', "limit": 38, "accepted": value <= 38}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Evaluate a Model and Record Its Release Evidence')
    parser.add_argument("input", nargs="?", type=int, default=4, choices=range(0, 17),
                        help='Missed defects', metavar="0..16")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
