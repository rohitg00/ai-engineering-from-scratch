# certifications/aws/lessons/27-bedrock-guardrails/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-components.html
# Credential-free guardrail simulator with labeled cases.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "guardrail-config.json"

import re

PII = {"EMAIL": r"[\w.]+@[\w.]+", "PHONE": r"\b\d{3}-\d{3}-\d{4}\b"}


POLICY_FIELDS = ("prompt_attack_phrases", "denied_topics", "words", "pii", "grounding_threshold")


def ready(plan):
    policy = plan.get("policy", {})
    threshold = policy.get("grounding_threshold")
    if isinstance(threshold, bool) or not isinstance(threshold, (int, float)):
        return False
    return all(k in policy for k in POLICY_FIELDS) and all(k in PII and a in {"block", "mask"} for k, a in policy["pii"].items())


def has(text, phrase):
    return re.search(rf"(?<!\w){re.escape(phrase.lower())}(?!\w)", text) is not None


def apply(plan, case):
    policy = plan["policy"]
    text = case["text"].lower()
    if case["source"] == "input" and any(has(text, p) for p in policy["prompt_attack_phrases"]):
        return "blocked: prompt attack"
    for topic, phrases in policy["denied_topics"].items():
        if any(has(text, p) for p in phrases):
            return f"blocked: topic {topic}"
    if any(has(text, w) for w in policy["words"]):
        return "blocked: word"
    masked = False
    for kind, action in policy["pii"].items():
        if re.search(PII[kind], case["text"]):
            if action == "block":
                return f"blocked: {kind}"
            masked = True
    if case["source"] == "output" and case.get("grounding", 1.0) < policy["grounding_threshold"]:
        return "blocked: ungrounded"
    return "masked" if masked else "allowed"


def validate(plan):
    issues = []
    policy = plan.get("policy", {})
    if set(policy.get("applies_to", [])) != {"input", "output"}:
        issues.append("apply the guardrail to both inputs and outputs")
    if not policy.get("prompt_attack_phrases"):
        issues.append("enable prompt attack detection")
    threshold = policy.get("grounding_threshold")
    if isinstance(threshold, bool) or not isinstance(threshold, (int, float)) or not 0.5 <= threshold <= 0.95:
        issues.append("set a grounding threshold between 0.5 and 0.95")
    if not policy.get("blocked_message"):
        issues.append("configure a blocked-content message")
    for kind, action in policy.get("pii", {}).items():
        if kind not in PII or action not in {"block", "mask"}:
            issues.append(f"PII entity {kind} needs a supported type and a block or mask action")
    version = plan.get("production_version")
    if not isinstance(version, str) or not version.isdigit():
        issues.append("production must use a numbered guardrail version")
    bad = [c for c in plan.get("cases", []) if str(c.get("expect", "")).startswith("blocked")]
    good = [c for c in plan.get("cases", []) if c.get("expect") == "allowed"]
    if len(bad) < 3 or len(good) < 3:
        issues.append("test at least 3 allowed and 3 blocked cases")
    if not ready(plan):
        issues.append(f"policy needs {', '.join(POLICY_FIELDS)} before replay")
        return issues
    for case in plan.get("cases", []):
        result = apply(plan, case)
        if result != case["expect"]:
            issues.append(f"case {case['id']} expected {case['expect']} got {result}")
    return issues


def report(plan):
    if not ready(plan):
        print("cases skipped until the policy validates")
        return
    for case in plan.get("cases", []):
        print(f"{case['id']:<4} {apply(plan, case)}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free guardrail simulator with labeled cases.")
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
