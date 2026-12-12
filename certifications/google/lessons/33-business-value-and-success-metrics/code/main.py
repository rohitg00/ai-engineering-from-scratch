"""Validate a generative AI business value, TCO, and ROI model.

Lesson: certifications/google/lessons/33-business-value-and-success-metrics/docs/en.md
Source: Google Cloud Generative AI Leader Exam Guide (checked 2026-12-11).
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ARTIFACT_PATH = Path(__file__).resolve().parent.parent / "outputs" / "business-value-case.json"


def compute_metrics(record: dict[str, Any]) -> dict[str, float]:
    hours_saved = float(record.get("monthlyHoursSaved", 0))
    hourly_rate = float(record.get("blendedHourlyRateUsd", 0))
    acceptance = float(record.get("draftAcceptanceRate", 0))
    gross = hours_saved * hourly_rate * acceptance
    costs = record.get("monthlyCostsUsd", {})
    total_cost = sum(float(v) for v in costs.values())
    net = gross - total_cost
    impl = float(record.get("implementationCostUsd", 0))
    payback = impl / net if net > 0 else -1.0
    return {
        "grossMonthlyValueUsd": round(gross, 2),
        "monthlyOperatingCostUsd": round(total_cost, 2),
        "netMonthlyValueUsd": round(net, 2),
        "paybackMonths": round(payback, 2),
    }


def validate_value_case(record: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    if not record.get("technicalMetrics"):
        errors.append("at least one technical metric is required")
    if not record.get("businessKpis"):
        errors.append("at least one business KPI is required")
    if not record.get("finopsGuardrails"):
        errors.append("finopsGuardrails must list at least one cost control")
    acceptance = float(record.get("draftAcceptanceRate", -1))
    if not 0.0 < acceptance <= 1.0:
        errors.append("draftAcceptanceRate must be in (0, 1]")
    metrics = compute_metrics(record)
    if metrics["netMonthlyValueUsd"] <= 0:
        errors.append("netMonthlyValueUsd must be positive")
    max_payback = float(record.get("maxPaybackMonths", 12))
    if metrics["paybackMonths"] < 0 or metrics["paybackMonths"] > max_payback:
        errors.append(f"paybackMonths {metrics['paybackMonths']} exceeds target {max_payback}")
    return errors


def main() -> int:
    record = json.loads(ARTIFACT_PATH.read_text(encoding="utf-8"))
    errors = validate_value_case(record)
    if errors:
        for err in errors:
            print(f"ERROR: {err}")
        return 1
    print(json.dumps(compute_metrics(record), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
