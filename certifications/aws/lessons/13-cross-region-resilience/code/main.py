# certifications/aws/lessons/13-cross-region-resilience/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/cross-region-inference.html
# Credential-free circuit breaker replay and resilience policy check.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "resilience-policy.json"

PREFIXES = {"us", "eu", "apac", "global"}
ALLOWED = {"none": PREFIXES, "us": {"us"}, "eu": {"eu"}, "apac": {"apac"}}


def replay(plan):
    state, failures, opened_at, trace = "closed", 0, None, []
    breaker = plan["breaker"]
    for tick, outcome in enumerate(plan["outcomes"]):
        if state == "open" and tick - opened_at >= breaker["cooldown_ticks"]:
            state = "half-open"
        if state == "open":
            trace.append("fallback")
            continue
        if outcome == "ok":
            state, failures = "closed", 0
            trace.append("primary")
        else:
            failures += 1
            trace.append("fallback")
            if state == "half-open" or failures >= breaker["failure_threshold"]:
                state, opened_at = "open", tick
    return trace


def validate(plan):
    issues = []
    profile = plan.get("inference_profile", "")
    prefix = profile.split(".", 1)[0]
    if prefix not in PREFIXES:
        issues.append("use a cross-Region inference profile ID with a geography prefix")
    elif prefix not in ALLOWED.get(plan.get("residency"), set()):
        issues.append("inference profile scope violates the residency rule")
    breaker = plan.get("breaker", {})
    if not 2 <= breaker.get("failure_threshold", 0) <= 10 or breaker.get("cooldown_ticks", 0) < 1:
        issues.append("breaker needs a threshold of 2-10 failures and a cool-down")
    retry = plan.get("retry", {})
    if retry.get("backoff") != "exponential" or not retry.get("jitter") or not isinstance(retry.get("max_attempts"), int) or isinstance(retry.get("max_attempts"), bool) or not 1 <= retry["max_attempts"] <= 5:
        issues.append("retries need exponential backoff with jitter and at most 5 attempts")
    chain = plan.get("fallback_chain", [])
    if not chain or chain[0] == profile:
        issues.append("fallback chain must start with a different model path")
    allowed = ALLOWED.get(plan.get("residency"), set())
    for fallback in chain:
        if str(fallback).split(".", 1)[0] not in allowed:
            issues.append(f"fallback {fallback} violates the residency rule")
    if not isinstance(plan.get("outcomes"), list) or not all(isinstance(o, str) for o in plan["outcomes"]):
        issues.append("provide an outcomes list to replay")
    if not plan.get("degraded_response"):
        issues.append("define an honest degraded response for when every path is open")
    return issues


def report(plan):
    if validate(plan) or not isinstance(plan.get("outcomes"), list):
        print("replay: skipped until the policy validates")
        return
    print("replay:", " ".join(replay(plan)))


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free circuit breaker replay and resilience policy check.")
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
