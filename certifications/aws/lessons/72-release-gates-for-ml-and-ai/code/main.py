"""Decision model for certifications/aws/lessons/72-release-gates-for-ml-and-ai/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-management.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 1 or x > 15:
        raise ValueError("Evaluation shards must be between 1 and 15")
    return 5 + 2 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'minutes for release checks', "limit": 17, "accepted": value <= 17}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Release Models, Prompts, Agents, and Retrieval Changes Safely')
    parser.add_argument("input", nargs="?", type=int, default=3, choices=range(1, 16),
                        help='Evaluation shards', metavar="1..15")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
