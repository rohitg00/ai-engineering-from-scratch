"""Companion code for:
certifications/google/lessons/02-prompts-and-context/docs/en.md
Validates prompt-engineering techniques, sampling parameters (temperature,
top-p, token budgets, output length), safety settings, and fallback rules
using offline prompt-contract fixtures.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

VALID_MODES = {"deterministic", "balanced", "creative"}
VALID_TECHNIQUES = {"zero-shot", "one-shot", "few-shot", "role-prompting", "prompt-chaining", "chain-of-thought", "react"}
VALID_SAFETY = {"block-low-and-above", "block-medium-and-above", "block-only-high"}


def validate_spec(spec: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    profiles = spec.get("profiles")
    if not isinstance(profiles, list) or not profiles:
        return ["profiles must be a non-empty list"]
    for item in profiles:
        pid = str(item.get("id", "")).strip() or "unknown"
        mode = item.get("mode")
        technique = item.get("technique")
        if mode not in VALID_MODES:
            errors.append(f"{pid}: invalid mode {mode!r}")
        if technique not in VALID_TECHNIQUES:
            errors.append(f"{pid}: invalid technique {technique!r}")
        temp = item.get("temperature")
        top_p = item.get("topP")
        if not isinstance(temp, (int, float)) or not 0.0 <= float(temp) <= 2.0:
            errors.append(f"{pid}: temperature must be between 0.0 and 2.0")
        elif mode == "deterministic" and float(temp) > 0.25:
            errors.append(f"{pid}: deterministic profile temperature {temp} exceeds 0.25")
        elif mode == "creative" and float(temp) < 0.5:
            errors.append(f"{pid}: creative profile temperature {temp} is too low (< 0.5)")
        if not isinstance(top_p, (int, float)) or not 0.0 < float(top_p) <= 1.0:
            errors.append(f"{pid}: topP must be in (0.0, 1.0]")
        examples = item.get("exampleCount", 0)
        if technique == "zero-shot" and examples != 0:
            errors.append(f"{pid}: zero-shot technique must have 0 examples")
        if technique == "few-shot" and examples < 2:
            errors.append(f"{pid}: few-shot technique requires at least 2 examples")
        if technique == "one-shot" and examples != 1:
            errors.append(f"{pid}: one-shot technique requires exactly 1 example")
        if technique == "prompt-chaining" and item.get("chainSteps", 0) < 2:
            errors.append(f"{pid}: prompt-chaining requires at least 2 chainSteps")
        inp = item.get("estimatedInputTokens", 0)
        out = item.get("maxOutputTokens", 0)
        win = item.get("contextWindowTokens", 0)
        if inp <= 0 or out <= 0 or inp + out > win:
            errors.append(f"{pid}: token budget {inp}+{out} exceeds contextWindowTokens {win}")
        if item.get("safetyLevel") not in VALID_SAFETY:
            errors.append(f"{pid}: invalid safetyLevel {item.get('safetyLevel')!r}")
        if not isinstance(item.get("fallbackRule"), str) or len(item["fallbackRule"].strip()) < 10:
            errors.append(f"{pid}: fallbackRule must be a clear non-empty instruction")
    return errors


def summarize(spec: dict[str, Any]) -> dict[str, Any]:
    errors = validate_spec(spec)
    if errors:
        raise ValueError("; ".join(errors))
    return {
        "profileCount": len(spec["profiles"]),
        "techniques": [p["technique"] for p in spec["profiles"]],
    }


def main() -> int:
    artifact = Path(__file__).resolve().parent.parent / "outputs" / "prompt-contract-spec.json"
    spec = json.loads(artifact.read_text(encoding="utf-8"))
    print(json.dumps(summarize(spec), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
