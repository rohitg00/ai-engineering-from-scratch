# certifications/aws/lessons/23-agentcore-runtime-gateway-memory/docs/en.md
# Exam guide: https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf
# Product reference: https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html
# Credential-free check of an AgentCore deployment plan.
import argparse
import json
import sys
from pathlib import Path


DEFAULT_PLAN = Path(__file__).resolve().parents[1] / "outputs" / "agentcore-plan.json"

MAX_LIFETIME_SECONDS = 8 * 3600
STRATEGIES = {"SEMANTIC", "SUMMARIZATION", "USER_PREFERENCE", "EPISODIC"}

OAUTH_OR_KEY = {"gateway-iam-role", "oauth-client-credentials", "oauth-authorization-code", "oauth-token-exchange", "api-key", "jwt-svid"}
OUTBOUND = {
    "openapi": OAUTH_OR_KEY,
    "mcp": OAUTH_OR_KEY,
    "smithy": {"gateway-iam-role", "oauth-client-credentials"},
    "api-gateway": {"gateway-iam-role", "api-key"},
}


def validate(plan):
    issues = []
    runtime = plan.get("runtime", {})
    if runtime.get("session_id_scope") != "per-user-conversation":
        issues.append("use one runtimeSessionId per user conversation")
    idle, lifetime = runtime.get("idle_timeout_seconds"), runtime.get("max_lifetime_seconds")
    if any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in (idle, lifetime)) or not 60 <= idle <= lifetime <= MAX_LIFETIME_SECONDS:
        issues.append("idle timeout and max lifetime must fit the 8-hour microVM limit")
    if runtime.get("state_store") not in {"agentcore-memory", "dynamodb"}:
        issues.append("persist state outside the ephemeral session")
    gateway = plan.get("gateway", {})
    if gateway.get("inbound_auth") not in {"oauth-jwt", "iam-sigv4"}:
        issues.append("production gateways need OAuth or IAM inbound authorization")
    for target in gateway.get("targets", []):
        outbound = target.get("outbound")
        kind = target.get("type")
        if kind == "lambda":
            if outbound != "gateway-iam-role":
                issues.append(f"lambda target {target.get('name')} must use the gateway service role")
        elif kind in OUTBOUND:
            if not isinstance(outbound, str) or outbound.strip() in {"", "none"}:
                issues.append(f"target {target.get('name')} needs outbound credentials")
            elif outbound not in OUTBOUND[kind]:
                issues.append(f"{kind} target {target.get('name')} does not support {outbound} outbound auth")
        else:
            issues.append(f"target {target.get('name')} has an unsupported type")
    memory = plan.get("memory", {})
    for strategy in memory.get("strategies", []):
        if strategy.get("type") not in STRATEGIES:
            issues.append(f"unknown memory strategy {strategy.get('type')}")
        if "{actorId}" not in strategy.get("namespace", ""):
            issues.append(f"namespace for {strategy.get('type')} must include {{actorId}}")
    expiry = memory.get("event_expiry_days")
    if isinstance(expiry, bool) or not isinstance(expiry, int) or not 3 <= expiry <= 3650:
        issues.append("set a memory event expiry that matches retention policy")
    if not plan.get("observability", {}).get("tracing"):
        issues.append("enable AgentCore Observability tracing")
    return issues


def report(plan):
    for target in plan.get("gateway", {}).get("targets", []):
        print(f"gateway target {str(target.get('name')):<14} {str(target.get('type')):<8} outbound {target.get('outbound')}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Credential-free check of an AgentCore deployment plan.")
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
