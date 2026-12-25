"""Decision model for certifications/aws/lessons/61-choose-modeling-approaches/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/models.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 10 or x > 120:
        raise ValueError("Model execution milliseconds must be between 10 and 120")
    return 35 + x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'milliseconds total', "limit": 100, "accepted": value <= 100}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Choose a Traditional Model, Foundation Model, or Retrieval')
    parser.add_argument("input", nargs="?", type=int, default=50, choices=range(10, 121),
                        help='Model execution milliseconds', metavar="10..120")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
