"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "lifecycle.json"


def evaluate(p):
    return {
        'quality': p['candidate'] - p['baseline'] >= p['min_gain'],
        'latency': p['latency_ms'] <= p['latency_budget_ms'],
        'slice_coverage': set(p['required_slices']) <= set(p['observed_slices']),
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
