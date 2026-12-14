"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from fractions import Fraction
from math import ceil
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "serving.json"


def evaluate(p):
    if p['rps_per_replica'] <= 0 or not 0 <= p['headroom_pct'] < 100:
        raise ValueError('throughput and headroom must leave positive usable capacity')
    usable = Fraction(str(p['rps_per_replica'])) * (1 - Fraction(str(p['headroom_pct'])) / 100)
    floor = ceil(Fraction(str(p['peak_rps'])) / usable)
    return {
        'replica_floor': floor,
        'promote': p['replicas'] >= floor and p['p95_ms'] <= p['slo_ms'] and p['schema_parity'],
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
