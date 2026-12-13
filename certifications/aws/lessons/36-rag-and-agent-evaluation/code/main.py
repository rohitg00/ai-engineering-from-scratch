# certifications/aws/lessons/36-rag-and-agent-evaluation/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://aws.amazon.com/blogs/machine-learning/build-reliable-ai-agents-with-amazon-bedrock-agentcore-evaluations/
# Credential-free trajectory matcher and layered diagnosis.
import argparse
import json
import math
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "agent-eval-suite.json"

MODES = {"exact", "in-order", "any"}


def num(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def match(expected, observed, mode):
    if mode == "exact":
        return expected == observed
    if mode == "any":
        return set(expected) <= set(observed)
    position = 0
    for tool in observed:
        if position < len(expected) and tool == expected[position]:
            position += 1
    return position == len(expected)


def diagnose(scores, threshold):
    if scores.get("tool_selection", 1) < threshold:
        return "fix tool selection"
    if scores.get("tool_parameters", 1) < threshold:
        return "fix tool parameters"
    if scores.get("retrieval_recall", 1) < threshold:
        return "fix retrieval"
    if scores.get("faithfulness", 1) < threshold:
        return "fix generation grounding"
    if scores.get("goal_success", 1) < threshold:
        return "fix planning"
    return "pass"


def required_scores(scenario):
    return {"goal_success"} if scenario.get("expects_refusal") else {"goal_success", "faithfulness"}


def scores_ok(scenario):
    scores = scenario.get("scores", {})
    return required_scores(scenario) <= set(scores) and all(num(v) for v in scores.values())


def threshold_ok(plan):
    threshold = plan.get("threshold", 0.8)
    return num(threshold) and 0 <= threshold <= 1


def validate(plan):
    issues = []
    threshold = plan.get("threshold", 0.8)
    if not threshold_ok(plan):
        issues.append("threshold must be a number from 0 to 1")
        return issues
    for scenario in plan.get("scenarios", []):
        sid = scenario.get("id")
        if not scenario.get("assertions"):
            issues.append(f"scenario {sid} needs goal assertions")
        mode = scenario.get("mode", "in-order")
        if mode not in MODES:
            issues.append(f"scenario {sid} has unknown trajectory mode {mode!r}")
        elif not match(scenario["expected_trajectory"], scenario["observed_trajectory"], mode):
            issues.append(f"scenario {sid} trajectory does not match ({scenario.get('mode', 'in-order')})")
        if len(scenario["observed_trajectory"]) > plan.get("max_steps", 6):
            issues.append(f"scenario {sid} uses too many steps")
        absent = sorted(required_scores(scenario) - set(scenario.get("scores", {})))
        if absent:
            issues.append(f"scenario {sid} is missing scores for {absent}")
            continue
        if not scores_ok(scenario):
            issues.append(f"scenario {sid} scores must be finite numbers")
            continue
        verdict = diagnose(scenario.get("scores", {}), threshold)
        if verdict != "pass":
            issues.append(f"scenario {sid}: {verdict}")
    if not any(s.get("expects_refusal") for s in plan.get("scenarios", [])):
        issues.append("include a scenario that must be refused")
    return issues


def report(plan):
    for scenario in plan.get("scenarios", []):
        verdict = diagnose(scenario["scores"], plan.get("threshold", 0.8)) if scores_ok(scenario) and threshold_ok(plan) else "missing or invalid scores"
        print(f"{scenario['id']}: {verdict}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free trajectory matcher and layered diagnosis.")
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
