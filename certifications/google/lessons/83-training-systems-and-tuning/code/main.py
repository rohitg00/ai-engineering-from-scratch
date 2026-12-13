"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from fractions import Fraction
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "training.json"


def evaluate(p):
    if p['model_gib'] > p['device_gib']:
        action = 'reduce memory or shard model'
    elif p['input_rows_s'] < p['compute_rows_s']:
        action = 'improve input throughput'
    else:
        action = 'benchmark data parallelism'
    cost = Fraction(str(p['trial_hours'])) * Fraction(str(p['workers'])) * Fraction(str(p['cost_per_worker_hour']))
    return {'next_experiment': action, 'within_budget': cost <= Fraction(str(p['budget']))}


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
