# certifications/aws/lessons/21-safeguarded-agent-workflows/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/step-functions/latest/dg/connect-to-resource.html
# Credential-free replay of an agent trace against loop limits.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "agent-guardrails.json"

def positive(value):
    return not isinstance(value, bool) and isinstance(value, (int, float)) and value > 0


def replay(plan):
    limits, findings, tokens, previous = plan["limits"], [], 0, None
    for index, step in enumerate(plan["trace"], start=1):
        tokens += step.get("tokens", 0)
        call = (step.get("tool"), step.get("args"))
        if index > limits["max_iterations"]:
            findings.append("iteration cap exceeded")
        if tokens > limits["token_budget"]:
            findings.append("token budget exceeded")
        if step.get("tool") and step["tool"] not in plan["tool_allowlist"]:
            findings.append(f"tool {step['tool']} is not allowlisted")
        if step.get("tool") and call == previous:
            findings.append("repeated identical tool call")
        rule = plan["approval"].get(step.get("tool"))
        if rule and step.get("args", {}).get("amount", 0) > rule["threshold"] and not step.get("approved_by"):
            findings.append(f"{step['tool']} above {rule['threshold']} needs approval")
        previous = call if step.get("tool") else None
    return findings


def validate(plan):
    issues = []
    limits = plan.get("limits", {})
    cap = limits.get("max_iterations")
    if isinstance(cap, bool) or not isinstance(cap, int) or not 1 <= cap <= 20:
        issues.append("set an iteration cap between 1 and 20")
    if not positive(limits.get("workflow_timeout_seconds")) or not positive(limits.get("tool_timeout_seconds")):
        issues.append("set workflow and tool timeouts")
    if not plan.get("permissions_boundary"):
        issues.append("attach a permissions boundary to the agent role")
    approval = plan.get("approval", {})
    for tool, rule in approval.items():
        if not positive(rule.get("wait_timeout_seconds")):
            issues.append(f"approval for {tool} needs an expiry")
        threshold = rule.get("threshold")
        if isinstance(threshold, bool) or not isinstance(threshold, (int, float)) or not 0 <= threshold < float("inf"):
            issues.append(f"approval for {tool} needs a nonnegative threshold")
    for tool in plan.get("write_tools", []):
        if tool not in plan.get("idempotent_tools", []):
            issues.append(f"write tool {tool} must be idempotent")
        if tool not in approval:
            issues.append(f"write tool {tool} needs an approval rule")
    tokens = [step.get("tokens") for step in plan.get("trace", [])]
    if any(isinstance(t, bool) or not isinstance(t, int) or t < 0 for t in tokens):
        issues.append("every trace step needs a nonnegative integer token count")
    missing = [k for k in ("max_iterations", "token_budget") if not positive(limits.get(k))]
    missing += [k for k in ("trace", "tool_allowlist", "approval") if k not in plan]
    if missing:
        issues.append(f"define {', '.join(missing)} before replaying the trace")
    if issues:
        return issues
    issues.extend(replay(plan))
    return issues


def report(plan):
    for step in plan.get("trace", []):
        print(f"{step.get('thought', '')[:40]:<40} {step.get('tool') or 'answer'}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free replay of an agent trace against loop limits.")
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
