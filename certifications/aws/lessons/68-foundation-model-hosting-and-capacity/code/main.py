"""Decision model for certifications/aws/lessons/68-foundation-model-hosting-and-capacity/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/model-customization-import-model.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 24:
        raise ValueError("Active requests must be between 0 and 24")
    return 8 + 0.75 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'GB estimated GPU memory', "limit": 16, "accepted": value <= 16}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Choose Foundation Model Hosting and Capacity')
    parser.add_argument("input", nargs="?", type=int, default=8, choices=range(0, 25),
                        help='Active requests', metavar="0..24")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
