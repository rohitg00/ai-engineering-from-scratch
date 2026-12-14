"""Decision model for certifications/aws/lessons/69-knowledge-base-indexing-and-refresh/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/kb-how-it-works.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 30:
        raise ValueError("Changed document batches must be between 0 and 30")
    return 6 + x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'minutes until refresh completes', "limit": 20, "accepted": value <= 20}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Configure and Refresh a Bedrock Knowledge Base')
    parser.add_argument("input", nargs="?", type=int, default=6, choices=range(0, 31),
                        help='Changed document batches', metavar="0..30")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
