# Offline decision exercise for Capstone: Defend an AI Strategy.
# Lesson: certifications/aws/lessons/89-ai-strategy-capstone/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html
# Numeric boundaries are exercise assumptions, not AWS requirements.

import argparse
import json
from pathlib import Path


def evaluate(approved, baseline, fallback, margin):
    if type(approved) is not int or not 0 <= approved <= 1:
        raise ValueError("approved must be an integer from 0 to 1")
    if type(baseline) is not int or not 0 <= baseline <= 1:
        raise ValueError("baseline must be an integer from 0 to 1")
    if type(fallback) is not int or not 0 <= fallback <= 1:
        raise ValueError("fallback must be an integer from 0 to 1")
    if type(margin) is not int or not -20 <= margin <= 20:
        raise ValueError("margin must be an integer from -20 to 20")
    if not approved or not fallback:
        return "hold: resolve governance and continuity"
    if not baseline:
        return "hold: establish a comparable baseline"
    if margin <= 0:
        return "redesign or stop: no conservative net benefit"
    return "fund one bounded and monitored pilot"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "outputs" / "scenario.json")
    args = parser.parse_args()
    values = json.loads(args.scenario.read_text(encoding="utf-8"))
    print(evaluate(**values))


if __name__ == "__main__":
    main()
