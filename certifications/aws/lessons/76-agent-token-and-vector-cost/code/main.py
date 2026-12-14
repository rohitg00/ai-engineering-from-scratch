"""Decision model for certifications/aws/lessons/76-agent-token-and-vector-cost/docs/en.md.

AWS service context: https://aws.amazon.com/bedrock/pricing/
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 18:
        raise ValueError("Additional agent model turns must be between 0 and 18")
    return 4 + 3 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'fixture cost units per task', "limit": 22, "accepted": value <= 22}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Control Token, Agent, and Vector Workload Costs')
    parser.add_argument("input", nargs="?", type=int, default=3, choices=range(0, 19),
                        help='Additional agent model turns', metavar="0..18")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
