"""Decision model for certifications/aws/lessons/66-human-and-rag-evaluation/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/evaluation.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 40:
        raise ValueError("Unsupported answers in 40 cases must be between 0 and 40")
    return 2.5 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'percent unsupported', "limit": 10, "accepted": value <= 10}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Evaluate Foundation Models and Retrieval with Separate Evidence')
    parser.add_argument("input", nargs="?", type=int, default=3, choices=range(0, 41),
                        help='Unsupported answers in 40 cases', metavar="0..40")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
