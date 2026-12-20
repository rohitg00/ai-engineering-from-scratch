"""Decision model for certifications/aws/lessons/74-agent-and-foundation-model-observability/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/observability.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 5000:
        raise ValueError("Tool milliseconds must be between 0 and 5000")
    return 3000 + x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'milliseconds to complete', "limit": 4500, "accepted": value <= 4500}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Trace Foundation Model and Agent Failures')
    parser.add_argument("input", nargs="?", type=int, default=800, choices=range(0, 5001),
                        help='Tool milliseconds', metavar="0..5000")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
