# Rehearse a Production DevOps Release
# Lesson: certifications/google/lessons/119-devops-release-capstone/docs/en.md
# Source: https://cloud.google.com/deploy/docs/overview
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
import math
from pathlib import Path
import re

SHA256_DIGEST = re.compile(r"sha256:[0-9a-f]{64}")


def evaluate(plan):
    findings = []
    stage_approved, prod_approved = plan["stage_approved"], plan["prod_approved"]
    staged = plan["staged_digest"]
    production = plan["production_digest"]
    rollback_verified, rollback_release = plan["rollback_verified"], plan["rollback_release"]
    slo_clear, telemetry_clear = plan["slo_clear"], plan["telemetry_clear"]
    retrieval_quality_clear = plan["retrieval_quality_clear"]
    cost, ceiling = plan["cost_per_success_cents"], plan["cost_limit_cents"]
    if not all(isinstance(flag, bool) for flag in (
        stage_approved, prod_approved, rollback_verified, slo_clear, telemetry_clear, retrieval_quality_clear,
    )):
        raise ValueError("Approval, rollback, reliability, retrieval quality, and telemetry flags must be booleans")
    if not all(type(value) is int or (type(value) is float and math.isfinite(value)) for value in (cost, ceiling)):
        raise ValueError("Cost and cost limit must be finite numbers")
    if not stage_approved or not prod_approved:
        findings.append("Record staging and production approvals")
    if not isinstance(staged, str) or not SHA256_DIGEST.fullmatch(staged) or staged != production:
        findings.append("Production candidate does not match staging evidence")
    if not rollback_verified or not isinstance(rollback_release, str) or not rollback_release.strip():
        findings.append("Verify a named rollback release")
    if not slo_clear or not telemetry_clear:
        findings.append("Pause promotion until reliability and telemetry clear")
    if not retrieval_quality_clear:
        findings.append("Pause promotion: retrieval quality misses the canary gate")
    if cost > ceiling:
        findings.append("Pause promotion: unit cost exceeds the release ceiling")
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
