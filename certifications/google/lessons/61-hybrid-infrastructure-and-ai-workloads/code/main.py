# Compare infrastructure designs under provisioning and cost constraints.
# Lesson: certifications/google/lessons/61-hybrid-infrastructure-and-ai-workloads/docs/en.md
# Guide: https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf
# Inputs and expected results are synthetic; no cloud account is required.

"""Evaluate a local architecture trade-off fixture (docs/en.md)."""

import argparse
import json
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "outputs" / "decision.json"


def evaluate(fixture, *, limit=None, budget=None):
    limit = fixture["limit"] if limit is None else limit
    budget = fixture["monthly_budget_usd"] if budget is None else budget
    if limit < 0 or budget < 0:
        raise ValueError("Limit and budget cannot be negative")
    candidates = []
    for option in fixture["options"]:
        misses = []
        if option["observation"] > limit:
            misses.append(f'{fixture["metric"]} exceeds {limit}')
        if option["monthly_usd"] > budget:
            misses.append(f'Monthly cost exceeds ${budget}')
        candidates.append({**option, "misses": misses})
    qualifying = [option for option in candidates if not option["misses"]]
    selection = min(qualifying, key=lambda option: (option["monthly_usd"], option["name"]), default=None)
    return {"selected": selection["name"] if selection else None, "candidates": candidates}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture", type=Path, nargs="?", default=OUTPUT)
    parser.add_argument("--limit", type=int)
    parser.add_argument("--budget", type=int)
    args = parser.parse_args()
    fixture = json.loads(args.fixture.read_text(encoding="utf-8"))
    result = evaluate(fixture, limit=args.limit, budget=args.budget)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
