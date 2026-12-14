"""Decision model for certifications/aws/lessons/59-foundation-model-training-data/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/model-customization.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 15:
        raise ValueError("Defect rate in whole percent must be between 0 and 15")
    return 4 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'expected defective records', "limit": 20, "accepted": value <= 20}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Prepare Data for Adaptation, Pretraining, and Distillation')
    parser.add_argument("input", nargs="?", type=int, default=4, choices=range(0, 16),
                        help='Defect rate in whole percent', metavar="0..15")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
