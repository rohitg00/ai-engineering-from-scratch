"""Decision model for certifications/aws/lessons/78-guardrails-scans-and-audit-evidence/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 12:
        raise ValueError("Unresolved blocking findings must be between 0 and 12")
    return x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'release blockers', "limit": 0, "accepted": value <= 0}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Apply Guardrails and Collect Security Release Evidence')
    parser.add_argument("input", nargs="?", type=int, default=1, choices=range(0, 13),
                        help='Unresolved blocking findings', metavar="0..12")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
