# certifications/aws/lessons/24-fm-api-integration-patterns/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html
# Credential-free check of FM call patterns and retry settings.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "integration-plan.json"

RETRYABLE = {"ThrottlingException", "ServiceUnavailableException", "ModelNotReadyException", "InternalServerException"}


def recommend(workload):
    if workload["waiting"] == "person":
        return "streaming" if workload["expected_seconds"] > 2 else "sync"
    if workload["waiting"] == "service":
        return "sync" if workload["expected_seconds"] <= workload["caller_timeout_seconds"] else "queue"
    return "batch" if workload.get("items", 0) >= 1000 else "queue"


def complete(workload):
    needed = {"person": ("expected_seconds",), "service": ("expected_seconds", "caller_timeout_seconds")}
    waiting = workload.get("waiting")
    if waiting not in ("person", "service", "nobody"):
        return False
    values = [workload.get(k) for k in needed[waiting]] if waiting in needed else [workload.get("items", 0)]
    return all(not isinstance(v, bool) and isinstance(v, (int, float)) and 0 <= v < float("inf") for v in values)


def validate(plan):
    issues = []
    for workload in plan.get("workloads", []):
        if not complete(workload):
            issues.append(f"workload {workload.get('id')} is missing timing fields")
            continue
        expected = recommend(workload)
        if workload.get("pattern") != expected:
            issues.append(f"workload {workload.get('id')} should use {expected}")
        if workload.get("pattern") == "queue" and not workload.get("dead_letter_queue"):
            issues.append(f"workload {workload.get('id')} needs a dead-letter queue")
    retry = plan.get("retry", {})
    if retry.get("mode") not in {"standard", "adaptive"} or not 2 <= retry.get("max_attempts", 0) <= 10:
        issues.append("use SDK standard or adaptive retries with 2-10 attempts")
    bad = set(retry.get("retry_on", [])) - RETRYABLE
    if bad:
        issues.append(f"do not retry {sorted(bad)}")
    durations = [w.get("expected_seconds", 0) for w in plan.get("workloads", []) if w.get("pattern") != "batch"]
    durations = [d for d in durations if not isinstance(d, bool) and isinstance(d, (int, float))]
    client = plan.get("client_timeout_seconds", 0)
    if durations and (isinstance(client, bool) or not isinstance(client, (int, float)) or not 0 < client < float("inf") or client < max(durations)):
        issues.append("client timeout is shorter than the longest expected generation")
    if not plan.get("per_tenant_quota"):
        issues.append("set per-tenant quotas at the API front door")
    return issues


def report(plan):
    for workload in plan.get("workloads", []):
        print(f"{str(workload.get('id')):<10} plan {str(workload.get('pattern')):<9} recommended {recommend(workload) if complete(workload) else 'unknown'}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of FM call patterns and retry settings.")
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
