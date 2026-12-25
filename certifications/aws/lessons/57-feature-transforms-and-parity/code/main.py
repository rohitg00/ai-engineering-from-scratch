"""Decision model for certifications/aws/lessons/57-feature-transforms-and-parity/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/feature-store.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 24:
        raise ValueError("Serving fallback must be between 0 and 24")
    return ((x - 12) ** 2) ** 0.5


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'units of feature skew', "limit": 1, "accepted": value <= 1}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Keep Feature Transforms Consistent from Training to Serving')
    parser.add_argument("input", nargs="?", type=int, default=10, choices=range(0, 25),
                        help='Serving fallback', metavar="0..24")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
