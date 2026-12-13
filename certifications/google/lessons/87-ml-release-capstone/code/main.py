"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "release.json"


def evaluate(p):
    traceable = all(p.get(k) for k in ('snapshot', 'candidate', 'owner', 'monitoring_owner'))
    candidate = p.get('candidate')
    fallback = p.get('fallback')
    reversible = bool(candidate and fallback and fallback != candidate and p['rollback_rehearsed'])
    quality = p['candidate_metric'] >= p['baseline_metric'] and p['worst_slice'] >= p['slice_floor']
    if not p['canary_healthy']:
        action = 'rollback' if reversible else 'declare incident'
    elif traceable and reversible and quality and p['access_reviewed']:
        action = 'promote'
    else:
        action = 'hold'
    return {'decision': action, 'traceable': traceable, 'quality': quality, 'reversible': reversible}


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
