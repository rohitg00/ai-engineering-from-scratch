"""Decision model for certifications/aws/lessons/63-prompting-and-model-customization/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/model-customization.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 10:
        raise ValueError("Demonstration count must be between 0 and 10")
    return 600 + 140 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'input tokens', "limit": 1200, "accepted": value <= 1200}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Select Prompting or Foundation Model Customization')
    parser.add_argument("input", nargs="?", type=int, default=3, choices=range(0, 11),
                        help='Demonstration count', metavar="0..10")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
