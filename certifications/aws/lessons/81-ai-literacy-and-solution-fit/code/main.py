# Offline decision exercise for AI Literacy and Solution Fit.
# Lesson: certifications/aws/lessons/81-ai-literacy-and-solution-fit/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html
# Numeric boundaries are exercise assumptions, not AWS requirements.

import argparse
import json
from pathlib import Path


def evaluate(ambiguous, writes):
    if type(ambiguous) is not int or not 0 <= ambiguous <= 100:
        raise ValueError("ambiguous must be an integer from 0 to 100")
    if type(writes) is not int or not 0 <= writes <= 1:
        raise ValueError("writes must be an integer from 0 to 1")
    if ambiguous == 0:
        return "enforce fixed rules"
    if writes:
        return "hold autonomous writes"
    return "evaluate a read-only assistant"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "outputs" / "scenario.json")
    args = parser.parse_args()
    values = json.loads(args.scenario.read_text(encoding="utf-8"))
    print(evaluate(**values))


if __name__ == "__main__":
    main()
