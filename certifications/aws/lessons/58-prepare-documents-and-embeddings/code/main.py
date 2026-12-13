"""Decision model for certifications/aws/lessons/58-prepare-documents-and-embeddings/docs/en.md.

AWS service context: https://docs.aws.amazon.com/bedrock/latest/userguide/kb-chunking.html
All values are fixtures for an offline exercise, not AWS limits.
"""

import argparse
import json


def measure(x):
    if x < 0 or x > 48:
        raise ValueError("Overlap tokens per transition must be between 0 and 48")
    return 8 * x


def decide(x):
    value = measure(x)
    return {"input": x, "value": value, "units": 'duplicated tokens', "limit": 160, "accepted": value <= 160}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Prepare Documents for Retrieval and Embedding')
    parser.add_argument("input", nargs="?", type=int, default=12, choices=range(0, 49),
                        help='Overlap tokens per transition', metavar="0..48")
    print(json.dumps(decide(parser.parse_args().input), indent=2))
