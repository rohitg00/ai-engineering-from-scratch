# certifications/aws/lessons/37-troubleshooting-genai-applications/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/troubleshooting-api-error-codes.html
# Credential-free incident diagnosis from symptoms and signals.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "incident-runbook.json"

RUNBOOK = {
    "ThrottlingException": "backoff-and-capacity",
    "ServiceUnavailableException": "backoff-and-capacity",
    "ValidationException:input-too-long": "trim-context",
    "ValidationException": "fix-request",
    "AccessDeniedException": "fix-permissions",
    "ModelTimeoutException": "shorten-request",
    "stop_reason:max_tokens": "raise-max-tokens",
    "retrieval:miss": "fix-retrieval",
    "retrieval:hit-unfaithful": "fix-grounding",
    "kb:stale-sync": "run-ingestion",
    "agent:repeated-tool": "fix-tool-contract",
    "guardrail:false-positive": "tune-guardrail",
}
NOT_FIXES = {"retry-unchanged", "switch-to-larger-model", "raise-iteration-cap"}


def diagnose(signal):
    return RUNBOOK.get(signal) or RUNBOOK.get(signal.split(":")[0]) or "investigate"


def validate(plan):
    issues = []
    for incident in plan.get("incidents", []):
        iid = incident.get("id")
        if not isinstance(incident.get("signal"), str) or not incident["signal"].strip():
            issues.append(f"incident {iid} needs the signal that was checked")
            continue
        expected = diagnose(incident["signal"])
        if incident.get("fix") in NOT_FIXES:
            issues.append(f"incident {iid}: {incident['fix']} does not address the cause")
        elif incident.get("fix") != expected:
            issues.append(f"incident {iid} should apply {expected}")
        if not incident.get("added_to_eval_suite"):
            issues.append(f"incident {iid} should become an evaluation case")
    return issues


def report(plan):
    for incident in plan.get("incidents", []):
        signal = incident.get("signal")
        print(f"{incident.get('id')}: {signal} -> {diagnose(signal) if isinstance(signal, str) and signal else 'needs a signal'}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free incident diagnosis from symptoms and signals.")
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
