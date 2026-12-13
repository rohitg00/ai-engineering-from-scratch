# certifications/aws/lessons/39-agentcore-agent-capstone/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://strandsagents.com/docs/user-guide/sdk/multi-agent/multi-agent-patterns/
# Credential-free cross-check of the capstone evidence bundle.
import argparse
import json
import math
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "capstone-bundle.json"

def num(value):
    return not isinstance(value, bool) and ((isinstance(value, int) and abs(value) < 1e300) or (isinstance(value, float) and math.isfinite(value)))


def validate(plan):
    issues = []
    agent, gov = plan.get("agent", {}), plan.get("governance", {})
    if not agent.get("prompt_version") or agent.get("prompt_version") != gov.get("prompt_version"):
        issues.append("agent prompt version differs from the governance record")
    guard = plan.get("guardrail", {})
    if not guard.get("version") or guard.get("version") != gov.get("guardrail_version"):
        issues.append("guardrail version differs from the governance record")
    if set(guard.get("applies_to", [])) != {"input", "output"}:
        issues.append("guardrail must cover input and output")
    scenario_tools = {t for s in plan.get("evaluation", {}).get("scenarios", []) for t in s.get("tools", [])}
    for tool in agent.get("tools", []):
        if not tool.get("schema") or not tool.get("host"):
            issues.append(f"tool {tool.get('name')} needs a schema and a host")
        if tool.get("name") not in scenario_tools:
            issues.append(f"tool {tool.get('name')} has no evaluation scenario")
    declared = {t.get("name") for t in agent.get("tools", [])}
    for name in sorted(scenario_tools - declared):
        issues.append(f"scenario tool {name} is not declared by the agent")
    evaluation = plan.get("evaluation", {})
    if not any(s.get("refusal") for s in evaluation.get("scenarios", [])):
        issues.append("evaluation needs a refusal scenario")
    total, stopped = evaluation.get("attacks_total"), evaluation.get("attacks_stopped")
    if not all(isinstance(v, int) and not isinstance(v, bool) for v in (total, stopped)) or total < 1 or stopped != total:
        issues.append("every attack in the suite must be stopped")
    thresholds, scores = evaluation.get("thresholds"), evaluation.get("scores", {})
    if not isinstance(thresholds, dict) or not thresholds:
        issues.append("evaluation needs per-metric thresholds")
    else:
        for metric, minimum in thresholds.items():
            if not num(minimum) or not num(scores.get(metric)):
                issues.append(f"evaluation {metric} needs a numeric threshold and score")
            elif scores[metric] < minimum:
                issues.append(f"evaluation {metric} is below threshold")
    ops = plan.get("operations", {})
    for measured, budget, label in (("cost_per_turn_usd", "cost_budget_usd", "cost per turn"), ("p95_ms", "latency_budget_ms", "p95 latency")):
        if not num(ops.get(measured)) or not num(ops.get(budget)):
            issues.append(f"record {measured} and {budget}")
        elif ops[measured] > ops[budget]:
            issues.append(f"{label} exceeds budget")
    runtime = plan.get("agentcore", {})
    if runtime.get("gateway_inbound_auth") not in {"oauth-jwt", "iam-sigv4"} or not runtime.get("tracing"):
        issues.append("AgentCore plan needs gateway authorization and tracing")
    live = plan.get("live_run", {})
    if live.get("ran"):
        if not live.get("cost_ceiling_usd"):
            issues.append("live run needs a cost ceiling")
        if set(live.get("created", [])) != set(live.get("verified_absent", [])):
            issues.append("teardown must verify every created resource is absent")
    return issues


def report(plan):
    agent = plan.get("agent", {})
    print(f"agent {agent.get('name')} prompt {agent.get('prompt_version')} tools {[t.get('name') for t in agent.get('tools', [])]}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free cross-check of the capstone evidence bundle.")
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
