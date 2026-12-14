"""Decision model for certifications/aws/lessons/75-endpoint-scaling-and-training-cost/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/automatic-scaling.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 25:
        raise ValueError("Active instance-hours must be between 0 and 25")
    return 4 + 1.8 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'fixture cost units', "limit": 22, "accepted": value <= 22}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Manage Endpoint Capacity, Scaling, and Training Costs')
    parser.add_argument("input", nargs="?", type=int, default=5, choices=range(0, 26),
                        help='Active instance-hours', metavar="0..25")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
