"""Credential-free lab for this lesson's docs/en.md."""

import argparse
import json
from pathlib import Path

FIXTURE = Path(__file__).resolve().parents[1] / "outputs" / "low-code.json"


def evaluate(p):
    task = p['task']
    if task in {'extract', 'translate', 'image_labels'}:
        return {'route': {'extract': 'Document AI', 'translate': 'Translation', 'image_labels': 'Vision'}[task]}
    if task == 'generate':
        return {'route': 'Model Garden evaluation'}
    if task not in {'forecast', 'classify', 'regress', 'cluster'}:
        raise ValueError('unsupported task')
    if task != 'cluster' and not p['labeled']:
        return {'route': 'collect training targets'}
    if p['warehouse_sql']:
        return {'route': 'BigQuery ML'}
    return {'route': 'compare supported AutoML objectives'}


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
