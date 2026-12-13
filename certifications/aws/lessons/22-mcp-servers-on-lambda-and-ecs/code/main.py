# certifications/aws/lessons/22-mcp-servers-on-lambda-and-ecs/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://modelcontextprotocol.io/specification/2025-06-18/server/tools
# Credential-free check of an MCP tool hosting plan.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "mcp-hosting-plan.json"

LAMBDA_MAX_SECONDS = 1800
LAMBDA_MAX_MEMORY_MB = 10240


def placeable(tool):
    values = (tool.get("max_runtime_seconds"), tool.get("memory_mb", 128))
    return all(not isinstance(v, bool) and isinstance(v, (int, float)) and 0 < v < float("inf") for v in values)


def placement(tool):
    if tool["max_runtime_seconds"] > LAMBDA_MAX_SECONDS or tool.get("stateful") or tool.get("gpu"):
        return "ecs"
    if tool.get("memory_mb", 128) > LAMBDA_MAX_MEMORY_MB:
        return "ecs"
    return "lambda"


def validate(plan):
    issues = []
    for tool in plan.get("tools", []):
        if not placeable(tool):
            issues.append(f"tool {tool.get('name')} needs a positive max_runtime_seconds and memory_mb")
        elif tool.get("host") not in {"lambda", "ecs"}:
            issues.append(f"tool {tool.get('name')} needs a lambda or ecs host")
        elif placement(tool) == "ecs" and tool.get("host") == "lambda":
            issues.append(f"tool {tool.get('name')} belongs on ecs")
        if not tool.get("input_schema"):
            issues.append(f"tool {tool.get('name')} needs an input schema")
        limit = tool.get("max_result_kb")
        if isinstance(limit, bool) or not isinstance(limit, (int, float)) or not 0 < limit <= 256:
            issues.append(f"tool {tool.get('name')} must bound its result size")
    server = plan.get("server", {})
    if server.get("transport") != "streamable-http":
        issues.append("remote servers should use streamable HTTP")
    if server.get("auth") not in {"oauth", "iam-sigv4"}:
        issues.append("remote MCP servers must authenticate clients")
    if server.get("authorize_from") != "identity":
        issues.append("authorize tool calls from the caller identity")
    if server.get("tool_errors") != "isError-result":
        issues.append("return tool failures as isError results")
    return issues


def report(plan):
    for tool in plan.get("tools", []):
        print(f"{str(tool.get('name')):<16} host {str(tool.get('host')):<7} recommended {placement(tool) if placeable(tool) else 'unknown'}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of an MCP tool hosting plan.")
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
