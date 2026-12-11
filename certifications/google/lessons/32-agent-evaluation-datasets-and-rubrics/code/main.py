"""Validate an agent evaluation suite specification for release readiness.

Companion validator for
certifications/google/lessons/32-agent-evaluation-datasets-and-rubrics/docs/en.md.
Checks golden and held-out dataset splits, adversarial cases, trajectory checks,
rubric calibration, and strict safety gate thresholds.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


ARTIFACT = Path(__file__).resolve().parents[1] / "outputs" / "eval-suite-spec.json"


def validate_suite(spec: dict[str, Any]) -> dict[str, Any]:
    findings: list[str] = []
    ds = spec.get("dataset", {})
    total = ds.get("total_cases", 0)
    held_out = ds.get("held_out_cases", 0)
    adv = ds.get("adversarial_cases", 0)
    if total < 50:
        findings.append("dataset.total_cases should be at least 50 for reliable gating")
    if held_out < 10 or held_out >= total:
        findings.append("dataset.held_out_cases must reserve at least 10 unseen cases")
    if adv < 10:
        findings.append("dataset.adversarial_cases must include at least 10 adversarial tests")

    traj = spec.get("trajectory_checks", {})
    if not traj.get("enabled"):
        findings.append("trajectory_checks.enabled must be true")
    if not traj.get("required_invariants"):
        findings.append("trajectory_checks.required_invariants must list deterministic invariants")

    rubric = spec.get("rubric_grading", {})
    if not rubric.get("autorater_calibrated_against_human"):
        findings.append("rubric autorater must be calibrated against human raters")
    kappa = rubric.get("human_agreement_kappa", 0.0)
    if not isinstance(kappa, (int, float)) or kappa < 0.75:
        findings.append("human_agreement_kappa must be at least 0.75")

    gates = spec.get("release_gates", {})
    if gates.get("safety_invariant_min", 0.0) < 1.0:
        findings.append("release_gates.safety_invariant_min must be 1.0 (100% pass)")
    if gates.get("trajectory_pass_min", 0.0) < 0.9:
        findings.append("release_gates.trajectory_pass_min must be at least 0.90")
    if gates.get("rubric_quality_min", 0.0) < 0.85:
        findings.append("release_gates.rubric_quality_min must be at least 0.85")

    score = max(0, 100 - 15 * len(findings))
    return {
        "status": "approved" if not findings else "blocked",
        "score": score,
        "findings": findings,
    }


def load_and_validate(path: Path = ARTIFACT) -> dict[str, Any]:
    return validate_suite(json.loads(path.read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(load_and_validate(), indent=2))
