# Build and Secure Delivery Pipelines
# Lesson: certifications/google/lessons/101-build-and-secure-delivery/docs/en.md
# Source: https://cloud.google.com/binary-authorization/docs/overview
# Offline policy rehearsal; does not call Google Cloud.
import argparse
import json
from pathlib import Path
import re

SHA256_DIGEST = re.compile(r"sha256:[0-9a-f]{64}")


def evaluate(plan):
    findings = []
    candidate = plan["candidate_digest"]
    if not isinstance(candidate, str) or not SHA256_DIGEST.fullmatch(candidate):
        findings.append("Pin the candidate to an immutable SHA-256 digest")
    if not plan["tested_digest"] or plan["tested_digest"] != plan["candidate_digest"]:
        findings.append("Promote the digest that passed tests")
    if plan["attested_digest"] != plan["candidate_digest"]:
        findings.append("Require an attestation for the candidate digest")
    if plan["auth"] != "federated":
        findings.append("Replace persistent pipeline credentials")
    if set(plan["build_secrets"]) & set(plan["runtime_secrets"]):
        findings.append("Keep application runtime secrets out of the build")
    if not plan["production_approval"]:
        findings.append("Obtain independent production approval")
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
