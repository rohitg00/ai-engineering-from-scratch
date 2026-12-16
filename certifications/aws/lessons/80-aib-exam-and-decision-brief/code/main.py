# Offline decision exercise for AIB-C01 and the AI Decision Brief.
# Lesson: certifications/aws/lessons/80-aib-exam-and-decision-brief/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html
# Numeric boundaries are exercise assumptions, not AWS requirements.

import argparse
import json
from pathlib import Path


def evaluate(baseline, owners):
    if type(baseline) is not int or not 0 <= baseline <= 100:
        raise ValueError("baseline must be an integer from 0 to 100")
    if type(owners) is not int or not 0 <= owners <= 2:
        raise ValueError("owners must be an integer from 0 to 2")
    return "ready for experiment review" if baseline >= 30 and owners == 2 else "collect missing evidence"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "outputs" / "scenario.json")
    args = parser.parse_args()
    values = json.loads(args.scenario.read_text(encoding="utf-8"))
    print(evaluate(**values))


if __name__ == "__main__":
    main()
