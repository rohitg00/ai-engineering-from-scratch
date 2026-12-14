"""Decision model for certifications/aws/lessons/56-data-layout-and-vector-stores/docs/en.md.

AWS service context: https://docs.aws.amazon.com/athena/latest/ug/partitions.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 1 or x > 24:
        raise ValueError("Partitions matched must be between 1 and 24")
    return x * 4


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'MB scanned', "limit": 32, "accepted": value <= 32}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Lay Out a Data Lake and Choose a Vector Store')
    parser.add_argument("input", nargs="?", type=int, default=6, choices=range(1, 25),
                        help='Partitions matched', metavar="1..24")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
