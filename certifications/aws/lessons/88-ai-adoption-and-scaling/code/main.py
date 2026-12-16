# Offline decision exercise for AI Adoption, Workforce Change, and Scaling.
# Lesson: certifications/aws/lessons/88-ai-adoption-and-scaling/docs/en.md
# Blueprint: https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html
# Numeric boundaries are exercise assumptions, not AWS requirements.

import argparse
import json
from pathlib import Path


def evaluate(trained, available, stable):
    if type(trained) is not int or not 0 <= trained <= 100:
        raise ValueError("trained must be an integer from 0 to 100")
    if type(available) is not int or not 0 <= available <= 1:
        raise ValueError("available must be an integer from 0 to 1")
    if type(stable) is not int or not 0 <= stable <= 1:
        raise ValueError("stable must be an integer from 0 to 1")
    if not stable:
        return "hold: investigate pilot guardrails"
    if not available:
        return "hold: rehearse fallback"
    if trained < 80:
        return "train the next cohort before expansion"
    return "approve one monitored rollout wave"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scenario", type=Path, nargs="?",
                        default=Path(__file__).resolve().parents[1] / "outputs" / "scenario.json")
    args = parser.parse_args()
    values = json.loads(args.scenario.read_text(encoding="utf-8"))
    print(evaluate(**values))


if __name__ == "__main__":
    main()
