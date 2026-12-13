# certifications/aws/lessons/12-dynamic-model-routing-and-switching/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/prompt-routing.html
# Credential-free check and simulator for a model routing table.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "routing-config.json"

def route(plan, tier):
    minimum = plan["tiers"][tier]
    qualified = [m for m in plan["models"] if m["quality"].get(tier, 0) >= minimum]
    if not qualified:
        return None
    return min(qualified, key=lambda m: m["cost_per_1k_tokens"])["model_id"]


def validate(plan):
    issues = []
    if plan.get("source") not in {"appconfig", "parameter-store"}:
        issues.append("model choice must come from managed configuration, not code")
    ids = {m.get("model_id") for m in plan.get("models", [])}
    for model in plan.get("models", []):
        if not model.get("eval_run"):
            issues.append(f"{model.get('model_id')} has no evaluation run")
        if model.get("fallback") not in ids or model.get("fallback") == model.get("model_id"):
            issues.append(f"{model.get('model_id')} needs a different configured fallback")
        if model.get("region") not in plan.get("allowed_regions", []):
            issues.append(f"{model.get('model_id')} is outside the allowed Regions")
    tiers = plan.get("tiers")
    if not isinstance(tiers, dict) or not tiers:
        issues.append("define at least one routing tier")
    for tier in (tiers if isinstance(tiers, dict) else {}):
        if route(plan, tier) is None:
            issues.append(f"tier {tier} has no qualified model")
    rollout = plan.get("rollout") if isinstance(plan.get("rollout"), dict) else {}
    alarm = rollout.get("rollback_alarm")
    if not isinstance(alarm, str) or not alarm.strip():
        issues.append("configuration rollout needs a rollback alarm")
    return issues


def report(plan):
    if not isinstance(plan.get("tiers"), dict):
        return
    for tier in plan["tiers"]:
        print(f"{tier:<10} -> {route(plan, tier)}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check and simulator for a model routing table.")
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
