"""Decision model for certifications/aws/lessons/73-drift-alerts-and-response/docs/en.md.

AWS service context: https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 30:
        raise ValueError("Recent flagged rate in whole percent must be between 0 and 30")
    return ((x - 8) ** 2) ** 0.5


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'percentage-point change', "limit": 5, "accepted": value <= 5}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Detect Data and Model Drift and Respond with Evidence')
    parser.add_argument("input", nargs="?", type=int, default=10, choices=range(0, 31),
                        help='Recent flagged rate in whole percent', metavar="0..30")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
