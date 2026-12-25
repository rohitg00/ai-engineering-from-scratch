"""Decision model for certifications/aws/lessons/70-agent-deployment-and-state/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 25:
        raise ValueError("Retry wait seconds must be between 0 and 25")
    return 7 + x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'seconds before a retry', "limit": 15, "accepted": value <= 15}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Deploy an Agent with Boundaries Around State and Tools')
    parser.add_argument("input", nargs="?", type=int, default=5, choices=range(0, 26),
                        help='Retry wait seconds', metavar="0..25")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
