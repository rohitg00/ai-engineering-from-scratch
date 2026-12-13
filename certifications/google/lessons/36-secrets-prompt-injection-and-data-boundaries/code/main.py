"""Validate a Model Armor, Cloud DLP, Secret Manager, and CMEK defense manifest.

Companion validator for
certifications/google/lessons/36-secrets-prompt-injection-and-data-boundaries/docs/en.md.
Checks Model Armor ingress/egress screening, Cloud DLP redaction, zero secrets
in prompts, CMEK encryption, and deterministic tool callbacks.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "model-armor-defense.json"
REQUIRED_DETECTORS = {"prompt_injection", "jailbreak", "malicious_uri", "sdp_sensitive_data"}
KMS_KEY_URI_RE = re.compile(
    r"^projects/[^/]+/locations/[^/]+/keyRings/[^/]+/cryptoKeys/[^/]+$"
)


def validate_defense(manifest: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    ma = manifest.get("model_armor", {})
    if not ma.get("enabled") or not ma.get("template_id"):
        findings.append("model_armor must be enabled with a template_id")
    if not ma.get("screen_user_prompts"):
        findings.append("model_armor must screen user prompts")
    if not ma.get("screen_tool_and_retrieval_outputs"):
        findings.append("model_armor must screen tool and retrieval outputs for indirect injection")
    if not REQUIRED_DETECTORS.issubset(set(ma.get("detectors", []))):
        findings.append("model_armor.detectors must cover prompt_injection, jailbreak, malicious_uri, and sdp_sensitive_data")

    dlp = manifest.get("dlp", {})
    if not dlp.get("enabled") or not dlp.get("redact_before_logging"):
        findings.append("dlp must be enabled with redact_before_logging=true")
    if not dlp.get("info_types"):
        findings.append("dlp.info_types must list sensitive data categories")

    sec = manifest.get("secrets", {})
    if sec.get("provider") != "Secret Manager":
        findings.append("secrets.provider must be Secret Manager")
    if sec.get("secrets_in_prompt") is not False:
        findings.append("secrets_in_prompt must be false")

    cmek = manifest.get("cmek", {})
    if not cmek.get("enabled") or not KMS_KEY_URI_RE.fullmatch(str(cmek.get("kms_key_uri", ""))):
        findings.append("cmek must be enabled with a valid Cloud KMS kms_key_uri")

    if not manifest.get("deterministic_tool_callback_enforced"):
        findings.append("deterministic_tool_callback_enforced must be true for defense in depth")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_defense(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
