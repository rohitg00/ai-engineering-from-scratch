"""Decision model for certifications/aws/lessons/77-workload-identity-and-networking/docs/en.md.

AWS service context: https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 2 or x > 16:
        raise ValueError("Granted actions (including required two) must be between 2 and 16")
    return x - 2


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'extra granted actions', "limit": 0, "accepted": value <= 0}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Secure Workload Identity, Secrets, and Network Paths')
    parser.add_argument("input", nargs="?", type=int, default=3, choices=range(2, 17),
                        help='Granted actions (including required two)', metavar="2..16")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
