"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "monitoring.json"


def evaluate(p):
    if p['sensitive_exposure']:
        action = 'contain and escalate'
    elif p['replay_mismatch']:
        action = 'repair training-serving skew'
    elif p['labels'] >= p['min_labels'] and p['quality_drop'] > p['quality_limit']:
        action = 'investigate outcome regression'
    elif p['input_distance'] > p['distance_limit']:
        action = 'investigate input drift'
    else:
        action = 'continue monitoring'
    return {'action': action}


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
