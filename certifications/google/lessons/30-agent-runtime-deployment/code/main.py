"""Validate an Agent Runtime deployment manifest for production readiness.

Companion validator for
certifications/google/lessons/30-agent-runtime-deployment/docs/en.md.
Checks runtime fit, dependency pinning, dedicated Agent Identity, Cloud Trace
observability, staging evaluation gates, and rollback targets.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "agent-runtime-deploy.json"
SHA256_RE = re.compile(r"^sha256:[0-9a-f]{64}$")
VALID_ENVS = {"dev", "staging", "prod"}


def validate_deployment(manifest: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    if manifest.get("runtime") != "Agent Runtime":
        findings.append("runtime must be Agent Runtime")

    profile = manifest.get("workload_profile", {})
    if profile.get("needs_gpu_self_hosting") or profile.get("needs_custom_k8s_sandbox"):
        findings.append("GPU self-hosting or custom K8s sandboxes belong on GKE, not Agent Runtime")

    pkg = manifest.get("packaging", {})
    if not pkg.get("dependencies_pinned"):
        findings.append("dependencies_pinned must be true")
    if not SHA256_RE.fullmatch(str(pkg.get("artifact_digest", ""))):
        findings.append("artifact_digest must be a 64-hex-character sha256 digest")

    sec = manifest.get("security", {})
    if sec.get("uses_default_compute_sa"):
        findings.append("must not use default Compute Engine service account")
    if not sec.get("agent_identity"):
        findings.append("dedicated agent_identity is required")
    if not sec.get("registered_in_agent_registry"):
        findings.append("deployed agent must be registered_in_agent_registry")

    obs = manifest.get("observability", {})
    if not obs.get("cloud_trace_enabled") or not obs.get("structured_logging_enabled"):
        findings.append("cloud_trace_enabled and structured_logging_enabled must both be true")

    promo = manifest.get("promotion", {})
    env = promo.get("environment")
    if env not in VALID_ENVS:
        findings.append(f"promotion.environment must be one of {sorted(VALID_ENVS)}, got {env!r}")
    elif env == "prod":
        if not promo.get("staging_eval_gate_passed"):
            findings.append("staging_eval_gate_passed must be true before prod promotion")
        if not promo.get("previous_stable_version"):
            findings.append("previous_stable_version rollback target is required for prod")
        if not promo.get("auto_rollback_on_slo_breach"):
            findings.append("auto_rollback_on_slo_breach must be enabled for prod")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_deployment(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
