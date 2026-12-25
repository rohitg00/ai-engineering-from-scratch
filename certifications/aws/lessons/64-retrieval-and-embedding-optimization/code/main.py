"""Decision model for certifications/aws/lessons/64-retrieval-and-embedding-optimization/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/rerank.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 1 or x > 30:
        raise ValueError("Candidate count must be between 1 and 30")
    return 30 + 2 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'milliseconds for retrieval and reranking', "limit": 70, "accepted": value <= 70}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Optimize Retrieval Without Hiding Its Failure Modes')
    parser.add_argument("input", nargs="?", type=int, default=8, choices=range(1, 31),
                        help='Candidate count', metavar="1..30")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
