"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "data-lineage.json"


def evaluate(p):
    eligible = [r for r in p['features'] if r['event'] <= p['as_of'] and r['available'] <= p['as_of']]
    latest = max(eligible, key=lambda r: (r['event'], r['available']), default=None)
    return {
        'value': latest['value'] if latest else None,
        'reproducible': all(p['run'].get(k) for k in ('dataset', 'split', 'code', 'model')),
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
