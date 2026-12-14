"""Readiness checks for certifications/aws/lessons/79-operate-an-existing-ml-workflow/docs/en.md.

The fixture uses synthetic schemas and evidence, never an AWS API.
Model approval context: https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html
"""

import argparse
import json
from pathlib import Path

DEFAULT_PACKET = Path(__file__).resolve().parents[1] / "outputs/readiness-packet.json"
VERSION_KEYS = ("model", "transform", "prompt", "tool_contract", "index")


def evaluate(packet):
    candidate = packet.get("candidate", {})
    rollback = packet.get("rollback")
    rollback_versions = rollback.get("versions") if isinstance(rollback, dict) else None
    data = packet.get("data", {})
    quality = packet.get("quality", {})
    rollout = packet.get("rollout", {})
    security = packet.get("security", {})
    gates = {
        "verified_dataset": bool(data.get("snapshot")) and data.get("split_leaks") == 0,
        "feature_parity": data.get("feature_skew") == 0,
        "artifact_lineage": all(candidate.get(key) for key in VERSION_KEYS),
        "retrieval_freshness": bool(data.get("approved_runbook")) and
        data.get("indexed_runbook") == data["approved_runbook"],
        "quality_floor": quality.get("recall", 0) >= 0.90 and quality.get("grounded_rate", 0) >= 0.95,
        "canary_health": 0 < rollout.get("percent", 0) <= 10 and
        "candidate_error_rate" in rollout and "baseline_error_rate" in rollout and
        rollout["candidate_error_rate"] <= rollout["baseline_error_rate"],
        "read_only_tool": security.get("tool_actions") == ["LookupWorkOrder"] and
        security.get("write_denied") is True,
        "rollback_ready": isinstance(rollback_versions, dict) and rollback.get("restore_tested") is True and
        all(rollback_versions.get(key) for key in VERSION_KEYS),
    }
    pending = [name for name, passed in gates.items() if not passed]
    return {"disposition": "review required" if pending else "ready for review",
            "pending": pending, "evidence": "offline fixture only"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate a synthetic MLA-C02 readiness packet.")
    parser.add_argument("packet", nargs="?", type=Path, default=DEFAULT_PACKET)
    packet = json.loads(parser.parse_args().packet.read_text(encoding="utf-8"))
    print(json.dumps(evaluate(packet), indent=2))
