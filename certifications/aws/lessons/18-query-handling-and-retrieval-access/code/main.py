# certifications/aws/lessons/18-query-handling-and-retrieval-access/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/kb-test-retrieve.html
# Credential-free check of a retrieval tool schema and query decomposer.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "retrieval-tool.json"

import re

FORBIDDEN = {"tenant", "access_label", "filter_expression"}


def decompose(question):
    question = question.strip().rstrip("?")
    parts = re.split(r"\s+and\s+(?=(?:what|which|how|when|who|tell|list|compare)\b)", question, flags=re.IGNORECASE)
    return [p.strip() for p in parts if p.strip()]


TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool}


def check_arguments(schema, args):
    props = schema["properties"]
    errors = [f"missing {name}" for name in schema.get("required", []) if name not in args]
    errors += [f"unknown {name}" for name in args if name not in props]
    for name, value in args.items():
        spec = props.get(name)
        if spec is None:
            continue
        kind = spec.get("type")
        if kind in TYPES and (not isinstance(value, TYPES[kind]) or (isinstance(value, bool) and kind != "boolean")):
            errors.append(f"{name} must be a {kind}")
            continue
        if "maxLength" in spec and len(value) > spec["maxLength"]:
            errors.append(f"{name} is too long")
        if "enum" in spec and value not in spec["enum"]:
            errors.append(f"{name} is not an allowed value")
        if ("minimum" in spec and value < spec["minimum"]) or ("maximum" in spec and value > spec["maximum"]):
            errors.append(f"{name} out of range")
    return errors


def validate(plan):
    issues = []
    tool = plan.get("tool", {})
    schema = tool.get("inputSchema", {}).get("json", {})
    props = schema.get("properties", {})
    if not tool.get("name") or len(tool.get("description", "")) < 40:
        issues.append("tool needs a name and a description the model can act on")
    query = props.get("query", {})
    if "query" not in schema.get("required", []) or query.get("type") != "string" or not isinstance(query.get("maxLength"), int) or isinstance(query.get("maxLength"), bool) or query["maxLength"] < 0:
        issues.append("query must be required and length-bounded")
    results = props.get("max_results", {})
    if "max_results" in props and results.get("type") != "integer":
        issues.append("max_results must be an integer")
    elif "max_results" in props and not all(isinstance(results.get(k), (int, float)) and not isinstance(results.get(k), bool) and abs(results[k]) < float("inf") for k in ("minimum", "maximum")):
        issues.append("max_results needs numeric minimum and maximum bounds")
    elif "max_results" in props and not 1 <= results["minimum"] <= results["maximum"]:
        issues.append("max_results bounds must satisfy 1 <= minimum <= maximum")
    elif results.get("maximum", 1000) > 10:
        issues.append("max_results must be bounded at 10 or fewer")
    if FORBIDDEN & set(props):
        issues.append("access scope must come from caller identity, not tool arguments")
    if schema.get("additionalProperties") is not False:
        issues.append("reject unknown tool arguments")
    for case in plan.get("cases", []):
        if decompose(case["question"]) != case["expected"]:
            issues.append(f"case {case['id']} decomposes differently than expected")
    return issues


def report(plan):
    for case in plan.get("cases", []):
        print(f"{case['id']}: {decompose(case['question'])}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of a retrieval tool schema and query decomposer.")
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
