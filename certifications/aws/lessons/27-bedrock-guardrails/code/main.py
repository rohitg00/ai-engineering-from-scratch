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


def apply(plan, case):
    policy = plan["policy"]
    text = case["text"].lower()
    if case["source"] == "input" and any(p in text for p in policy["prompt_attack_phrases"]):
        return "blocked: prompt attack"
    for topic, phrases in policy["denied_topics"].items():
        if any(p in text for p in phrases):
            return f"blocked: topic {topic}"
    if any(w in text.split() for w in policy["words"]):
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
    if not 0.5 <= policy.get("grounding_threshold", 0) <= 0.95:
        issues.append("set a grounding threshold between 0.5 and 0.95")
    if not policy.get("blocked_message"):
        issues.append("configure a blocked-content message")
    if plan.get("production_version") in (None, "DRAFT"):
        issues.append("production must use a numbered guardrail version")
    bad = [c for c in plan.get("cases", []) if c["expect"] != "allowed"]
    good = [c for c in plan.get("cases", []) if c["expect"] == "allowed"]
    if len(bad) < 3 or len(good) < 3:
        issues.append("test at least 3 allowed and 3 blocked cases")
    for case in plan.get("cases", []):
        result = apply(plan, case)
        if result != case["expect"]:
            issues.append(f"case {case['id']} expected {case['expect']} got {result}")
    return issues


def report(plan):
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
