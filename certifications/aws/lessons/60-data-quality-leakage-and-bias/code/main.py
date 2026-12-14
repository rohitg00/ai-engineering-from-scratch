"""Decision model for certifications/aws/lessons/60-data-quality-leakage-and-bias/docs/en.md.

AWS service context: https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 20:
        raise ValueError("Slice missing rate in whole percent must be between 0 and 20")
    return ((x - 3) ** 2) ** 0.5


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'percentage-point gap', "limit": 4, "accepted": value <= 4}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Gate Training Data for Quality, Leakage, and Bias')
    parser.add_argument("input", nargs="?", type=int, default=6, choices=range(0, 21),
                        help='Slice missing rate in whole percent', metavar="0..20")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
