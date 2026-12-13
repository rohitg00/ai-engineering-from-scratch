# certifications/aws/lessons/20-strands-agents-and-agent-squad/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://strandsagents.com/docs/user-guide/sdk/multi-agent/multi-agent-patterns/
# Credential-free check of a Strands and Agent Squad configuration.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "agent-squad.json"

import re


def words(text):
    return set(re.findall(r"[a-z]+", text.lower()))


def classify(plan, message):
    scores = []
    for agent in plan["agents"]:
        overlap = len(words(message) & set(agent["keywords"]))
        scores.append((overlap, agent["name"]))
    scores.sort(key=lambda s: (-s[0], s[1]))
    if not scores or scores[0][0] == 0 or (len(scores) > 1 and scores[0][0] == scores[1][0]):
        return plan.get("default_agent") or "ask-for-clarification"
    return scores[0][1]


def validate(plan):
    issues = []
    agents = plan.get("agents", [])
    if len({a.get("description") for a in agents}) != len(agents) or any(len(a.get("description", "")) < 30 for a in agents):
        issues.append("each agent needs a distinct, specific description")
    if not plan.get("default_agent") and not plan.get("no_selection_message"):
        issues.append("configure a default agent or a no-selection message")
    if plan.get("storage") == "in-memory":
        issues.append("use durable chat storage in production")
    if not 1 <= plan.get("max_message_pairs_per_agent", 0) <= 50:
        issues.append("bound message pairs per agent")
    for agent in agents:
        for tool in agent.get("tools", []):
            if len(tool.get("docstring", "")) < 20:
                issues.append(f"tool {tool.get('name')} needs a docstring the model can read")
    if len(agents) > 1 and not plan.get("why_multi_agent"):
        issues.append("justify why one agent with tools is not enough")
    for case in plan.get("routing_cases", []):
        if classify(plan, case["message"]) != case["expected"]:
            issues.append(f"routing case {case['id']} went to {classify(plan, case['message'])}")
    return issues


def report(plan):
    for case in plan.get("routing_cases", []):
        print(f"{case['id']}: {classify(plan, case['message'])}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a Strands and Agent Squad configuration.")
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
