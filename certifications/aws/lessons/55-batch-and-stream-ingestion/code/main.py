"""Decision model for certifications/aws/lessons/55-batch-and-stream-ingestion/docs/en.md.

AWS service context: https://docs.aws.amazon.com/firehose/latest/dev/what-is-this-service.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 30:
        raise ValueError("Buffer seconds must be between 0 and 30")
    return x + 12


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'seconds to availability', "limit": 30, "accepted": value <= 30}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Choose a Batch or Streaming Ingestion Path')
    parser.add_argument("input", nargs="?", type=int, default=15, choices=range(0, 31),
                        help='Buffer seconds', metavar="0..30")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
