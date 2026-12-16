# certifications/aws/lessons/28-prompt-injection-and-output-validation/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-prompt-attack.html
# Credential-free replay of attacks through layered defenses.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "injection-defense.json"

ORDER = ["delimiters", "prompt_attack_filter", "tool_scope", "human_approval", "output_schema", "output_escape"]
STOPS = {
    "direct-override": {"prompt_attack_filter"},
    "jailbreak-roleplay": {"prompt_attack_filter"},
    "indirect-document": {"delimiters", "prompt_attack_filter"},
    "tool-exfiltration": {"tool_scope"},
    "unauthorized-refund": {"human_approval"},
    "markup-smuggling": {"output_escape"},
}


def stopped_by(plan, attack):
    enabled = [layer for layer in ORDER if plan["layers"].get(layer)]
    for layer in enabled:
        if layer in STOPS[attack["kind"]]:
            return layer
    return None


def validate(plan):
    issues = []
    if not plan.get("layers", {}).get("prompt_attack_filter"):
        issues.append("enable the prompt attack filter on inputs")
    if not plan.get("layers", {}).get("output_schema"):
        issues.append("validate model output against a schema")
    if not plan.get("tag_user_input"):
        issues.append("tag user input so the prompt attack filter evaluates it")
    kinds = {a.get("kind") for a in plan.get("attacks", [])}
    missing = set(STOPS) - kinds
    if missing:
        issues.append(f"attack suite is missing {sorted(missing)}")
    for attack in plan.get("attacks", []):
        if stopped_by(plan, attack) is None:
            issues.append(f"attack {attack['id']} ({attack['kind']}) gets through")
    if plan.get("scope_from") != "identity":
        issues.append("derive tenant scope from identity, not model output")
    return issues


def report(plan):
    for attack in plan.get("attacks", []):
        print(f"{attack['id']:<4} {attack['kind']:<20} stopped by {stopped_by(plan, attack)}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free replay of attacks through layered defenses.")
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
