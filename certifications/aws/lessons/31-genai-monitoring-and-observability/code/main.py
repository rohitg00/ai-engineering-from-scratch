# certifications/aws/lessons/31-genai-monitoring-and-observability/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring.html
# Credential-free check of a GenAI monitoring plan with sample datapoints.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "monitoring-plan.json"

REQUIRED = {"errors", "latency", "tokens", "safety", "quality"}
LOG_FIELDS = {"request_id", "session_id", "model_id", "prompt_version", "guardrail_version"}


def well_formed(alarm):
    threshold = alarm.get("threshold")
    numeric = not isinstance(threshold, bool) and isinstance(threshold, (int, float)) and abs(threshold) < float("inf")
    metric = alarm.get("metric")
    return numeric and alarm.get("comparison") in {"above", "below"} and isinstance(metric, str) and bool(metric.strip())


def sample_value(value):
    return not isinstance(value, bool) and isinstance(value, (int, float)) and abs(value) < float("inf")


def firing(plan, sample):
    fired = []
    for alarm in filter(well_formed, plan["alarms"]):
        value = sample.get(alarm["metric"])
        if value is None or not sample_value(value):
            continue
        if (alarm["comparison"] == "above" and value > alarm["threshold"]) or (alarm["comparison"] == "below" and value < alarm["threshold"]):
            fired.append(alarm["name"])
    return fired


def validate(plan):
    issues = []
    for alarm in plan.get("alarms", []):
        if alarm.get("comparison") not in {"above", "below"}:
            issues.append(f"alarm {alarm.get('name')} needs an above or below comparison")
        elif not well_formed(alarm):
            issues.append(f"alarm {alarm.get('name')} needs a metric and a numeric threshold")
    covered = {a.get("category") for a in plan.get("alarms", []) if well_formed(a)}
    missing = REQUIRED - covered
    if missing:
        issues.append(f"add alarms for {sorted(missing)}")
    if not LOG_FIELDS <= set(plan.get("log_fields", [])):
        issues.append(f"logs must carry {sorted(LOG_FIELDS)}")
    if not plan.get("tracing", {}).get("per_step"):
        issues.append("trace each model, retrieval, tool, and guardrail step")
    if not plan.get("invocation_logging", {}).get("enabled") or not plan.get("invocation_logging", {}).get("kms"):
        issues.append("enable encrypted model invocation logging")
    if not plan.get("scheduled_eval", {}).get("cron"):
        issues.append("schedule a quality evaluation on sampled traffic")
    for case in plan.get("samples", []):
        bad = sorted(k for k, v in case["values"].items() if v is not None and not sample_value(v))
        if bad:
            issues.append(f"sample {case['id']} has non-numeric values for {bad}")
            continue
        if sorted(firing(plan, case["values"])) != sorted(case["expect"]):
            issues.append(f"sample {case['id']} fired {firing(plan, case['values'])}")
    return issues


def report(plan):
    for case in plan.get("samples", []):
        print(f"{case['id']}: {firing(plan, case['values'])}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a GenAI monitoring plan with sample datapoints.")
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
