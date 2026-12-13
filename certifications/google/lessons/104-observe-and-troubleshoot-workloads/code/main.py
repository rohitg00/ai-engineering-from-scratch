# Observe and Troubleshoot Workloads
# Lesson: certifications/google/lessons/104-observe-and-troubleshoot-workloads/docs/en.md
# Source: https://cloud.google.com/trace/docs/trace-log-integration
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
from pathlib import Path


def has_prohibited_field(value):
    if isinstance(value, dict):
        return bool({"email", "patient_id", "prompt"} & value.keys()) or any(
            has_prohibited_field(item) for item in value.values()
        )
    if isinstance(value, list):
        return any(has_prohibited_field(item) for item in value)
    return False


def evaluate(plan):
    findings = []
    if has_prohibited_field(plan["logs"]):
        findings.append("Redact prohibited fields before export")
    spans = [span for span in plan["spans"] if span["trace_id"] == plan["incident_trace"]]
    if not spans or not any(log.get("trace_id") == plan["incident_trace"] for log in plan["logs"]):
        findings.append("Collect matching logs and spans for the incident trace")
    elif not any(span["duration_ms"] >= plan["slow_span_ms"] for span in spans):
        findings.append("No slow span in this sample; inspect another trace")
    if not plan["alert_owner"]:
        findings.append("Route the alert to an accountable team")
    return findings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", nargs="?", type=Path,
                        default=Path(__file__).resolve().parents[1] / "outputs" / "review.json")
    args = parser.parse_args()
    try:
        findings = evaluate(json.loads(args.plan.read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(2, f"Invalid review packet: {exc}\n")
    print(json.dumps({"decision": "hold" if findings else "clear", "findings": findings}, indent=2))
    return int(bool(findings))


if __name__ == "__main__":
    raise SystemExit(main())
