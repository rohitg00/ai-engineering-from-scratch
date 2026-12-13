# Offline decision exercise for GenAI Adaptation and Evaluation.
# Lesson: certifications/aws/lessons/82-genai-adaptation-and-evaluation/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html
# Numeric boundaries are exercise assumptions, not AWS requirements.

import argparse
import json
from pathlib import Path


def evaluate(context, required, fresh):
    if type(context) is not int or not 1 <= context <= 100:
        raise ValueError("context must be an integer from 1 to 100")
    if type(required) is not int or not 1 <= required <= 100:
        raise ValueError("required must be an integer from 1 to 100")
    if type(fresh) is not int or not 0 <= fresh <= 1:
        raise ValueError("fresh must be an integer from 0 to 1")
    if not fresh:
        return "abstain: no current authorized source"
    if required > context:
        return "retrieve narrower evidence or abstain"
    return "draft with citations for review"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "outputs" / "scenario.json")
    args = parser.parse_args()
    values = json.loads(args.scenario.read_text(encoding="utf-8"))
    print(evaluate(**values))


if __name__ == "__main__":
    main()
