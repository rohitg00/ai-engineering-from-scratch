# Offline decision exercise for AI Business Value and Return on Investment.
# Lesson: certifications/aws/lessons/84-ai-business-value-and-roi/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html
# Numeric boundaries are exercise assumptions, not AWS requirements.

import argparse
import json
from pathlib import Path


def evaluate(benefits, costs, quality):
    if type(benefits) is not int or not 0 <= benefits <= 120:
        raise ValueError("benefits must be an integer from 0 to 120")
    if type(costs) is not int or not 1 <= costs <= 120:
        raise ValueError("costs must be an integer from 1 to 120")
    if type(quality) is not int or not 0 <= quality <= 1:
        raise ValueError("quality must be an integer from 0 to 1")
    if not quality:
        return "pause: guardrail breached"
    if benefits == costs:
        return "break even: verify assumptions"
    if benefits < costs:
        return "negative ROI: redesign or stop"
    return "positive ROI: review for expansion"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "outputs" / "scenario.json")
    args = parser.parse_args()
    values = json.loads(args.scenario.read_text(encoding="utf-8"))
    print(evaluate(**values))


if __name__ == "__main__":
    main()
