# certifications/aws/lessons/26-enterprise-integration-architecture/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock/latest/userguide/vpc-interface-endpoints.html
# Credential-free check of an enterprise GenAI integration architecture.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "integration-architecture.json"

REQUIRED_ENDPOINTS = {"bedrock-runtime", "s3"}
STAGES = ["build", "deploy-test", "evaluate", "approve", "deploy-prod"]


def validate(plan):
    issues = []
    for api in plan.get("apis", []):
        if api.get("auth") not in {"iam", "cognito", "lambda-authorizer"}:
            issues.append(f"api {api.get('name')} must authenticate callers")
        rate = api.get("throttle_rps")
        if isinstance(rate, bool) or not isinstance(rate, (int, float)) or not 0 < rate < float("inf"):
            issues.append(f"api {api.get('name')} needs throttling")
    for event in plan.get("events", []):
        if len(event.get("consumers", [])) > 1 and event.get("transport") != "eventbridge":
            issues.append(f"event {event.get('name')} fans out; use EventBridge")
    network = plan.get("network", {})
    missing = REQUIRED_ENDPOINTS - set(network.get("vpc_endpoints", []))
    if plan.get("data_classification") in {"confidential", "regulated"} and missing:
        issues.append(f"add VPC endpoints for {sorted(missing)}")
    if network.get("internet_gateway"):
        issues.append("workload subnets must not route to an internet gateway")
    stages = plan.get("pipeline", [])
    if [s for s in stages if s in STAGES] != STAGES:
        issues.append("pipeline must run build, test deploy, evaluate, approve, then production")
    if plan.get("client_credentials") == "long-lived":
        issues.append("clients must not hold long-lived AWS credentials")
    return issues


def report(plan):
    print("pipeline: " + " -> ".join(plan.get("pipeline", [])))


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of an enterprise GenAI integration architecture.")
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
