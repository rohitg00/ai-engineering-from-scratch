"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import hashlib
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "pipeline.json"


def evaluate(p):
    inputs = json.dumps([p['snapshot'], p['code'], p['params']], sort_keys=True, separators=(',', ':'))
    train = p['schema_valid'] and p['fresh_labels'] >= p['min_labels']
    return {
        'run_key': hashlib.sha256(inputs.encode()).hexdigest(),
        'train': train,
        'promote': train and p['parity'] and p['candidate_passed'] and p['approved'],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture", nargs="?", type=Path, default=FIXTURE)
    args = parser.parse_args()
    try:
        result = evaluate(json.loads(args.fixture.read_text(encoding="utf-8")))
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.error(str(error))
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
