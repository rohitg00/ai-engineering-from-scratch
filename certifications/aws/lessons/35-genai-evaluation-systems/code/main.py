# certifications/aws/lessons/35-genai-evaluation-systems/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/bedrock/evaluations/
# Credential-free release gate for an evaluation run.
import argparse
import json
import math
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "evaluation-run.json"

CATEGORIES = {"common", "edge", "safety"}


def num(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def validate(plan):
    issues = []
    data = plan.get("dataset", {})
    counts = data.get("counts", {})
    for category in sorted(CATEGORIES):
        count = counts.get(category, 0)
        if isinstance(count, bool) or not isinstance(count, int) or count < 10:
            issues.append(f"dataset needs at least 10 {category} cases")
    holdout = data.get("holdout_fraction")
    if not data.get("version") or isinstance(holdout, bool) or not isinstance(holdout, (int, float)) or not 0 < holdout < 1:
        issues.append("version the dataset and keep a holdout")
    judge = plan.get("judge", {})
    agreement = judge.get("human_agreement", 0)
    if not num(agreement) or not 0.8 <= agreement <= 1:
        issues.append("calibrate the judge to at least 0.8 agreement with human labels")
    if judge.get("family") == plan.get("candidate", {}).get("family"):
        issues.append("use a judge from a different model family when possible")
    thresholds = plan.get("thresholds", {})
    baseline = plan.get("baseline", {})
    tolerance = plan.get("regression_tolerance", 0)
    scores = plan.get("candidate", {}).get("scores", {})
    values = list(thresholds.values()) + list(baseline.values()) + list(scores.values()) + [tolerance]
    if not all(num(v) for v in values):
        issues.append("thresholds, baseline, tolerance, and scores must be finite numbers")
        return issues
    if not any(metric in scores for metric in thresholds):
        issues.append("gate at least one metric with a threshold and a candidate score")
    for metric, minimum in thresholds.items():
        score = scores.get(metric, 0)
        if score < minimum:
            issues.append(f"{metric} {score:.2f} is below threshold {minimum:.2f}")
    for metric, previous in baseline.items():
        if metric not in scores:
            issues.append(f"candidate has no {metric} score to compare with the baseline")
        elif previous - scores[metric] > tolerance + 1e-9:
            issues.append(f"{metric} regresses against baseline")
    return issues


def report(plan):
    for metric, score in plan.get("candidate", {}).get("scores", {}).items():
        print(f"{metric:<14} {score:.2f}" if num(score) else f"{metric:<14} invalid")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free release gate for an evaluation run.")
    parser.add_argument("plan", nargs="?", type=Path, default=DEFAULT_PLAN)
    args = parser.parse_args(argv)
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    issues = validate(plan)
    report(plan)
    for issue in issues:
        print(f"BLOCK: {issue}")
    print("PASS" if not issues else f"FAIL: {len(issues)} blocking issue(s)")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
