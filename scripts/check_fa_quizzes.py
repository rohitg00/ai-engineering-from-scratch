#!/usr/bin/env python3
"""Validate the Persian (fa) lesson quizzes against their canonical English sources.

Translated quizzes live in the gitignored i18n/fa/phases tree (the checked-out
copy of the `translations` branch). Only reader-facing text may change: the
question, each option, and the explanation. Everything else — the JSON shape,
lesson/title metadata, stage, id, option order, and the zero-based correct
index — must match the English source exactly.

Usage:
    python3 scripts/check_fa_quizzes.py             # validate + coverage summary
    python3 scripts/check_fa_quizzes.py --missing   # list quizzes with no fa copy
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EN_ROOT = ROOT / "phases"
FA_ROOT = ROOT / "i18n" / "fa" / "phases"

PERSIAN = re.compile(r"[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]")
# Inline code, links, and math must survive the translation byte-for-byte.
PROTECTED = re.compile(r"`[^`]+`|https?://\S+|\$[^$]+\$")
PLACEHOLDER = re.compile(r"PROTECT\s*\d+|⁣PROTECT")


def questions(data):
    return data if isinstance(data, list) else data.get("questions", [])


def strings(question):
    values = []
    for field in ("question", "explanation"):
        if field in question:
            values.append((field, question[field]))
    for index, option in enumerate(question.get("options", [])):
        values.append((f"options[{index}]", option))
    return values


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def is_technical(text: str) -> bool:
    """A code snippet, identifier, number, or one-word technical label.

    Those are intentionally kept in English (as the reviewed Persian
    quizzes do), so they must not be reported as untranslated prose.
    """
    if any(ch in text for ch in "`_(){}[]$/\\'\"=;") or re.search(r"\b\w+\.\w+", text):
        return True
    if len(text.split()) < 4 or re.fullmatch(r"[\d\s.,x×+%:-]+", text):
        return True
    return False


def validate(en_path: Path, fa_path: Path) -> tuple[list[str], list[str]]:
    """Return (errors, warnings) for one quiz pair."""
    errors: list[str] = []
    warnings: list[str] = []
    absolute = Path(en_path).resolve()
    rel = str(absolute.relative_to(EN_ROOT)) if absolute.is_relative_to(EN_ROOT) else str(en_path)
    try:
        en, fa = load(en_path), load(fa_path)
    except (OSError, ValueError) as exc:
        return [f"{rel}: cannot parse JSON: {exc}"], []

    if type(en) is not type(fa):
        return [f"{rel}: JSON shape changed ({type(en).__name__} -> {type(fa).__name__})"], []
    if isinstance(en, dict):
        en_meta = {k: v for k, v in en.items() if k != "questions"}
        fa_meta = {k: v for k, v in fa.items() if k != "questions"}
        if en_meta != fa_meta:
            errors.append(f"{rel}: lesson/title metadata changed: {en_meta!r} -> {fa_meta!r}")
        if set(en) != set(fa):
            errors.append(f"{rel}: top-level keys changed: {sorted(en)} -> {sorted(fa)}")

    en_q, fa_q = questions(en), questions(fa)
    if len(en_q) != len(fa_q):
        return errors + [f"{rel}: question count {len(en_q)} -> {len(fa_q)}"], warnings

    total = translated = 0
    for index, (source, target) in enumerate(zip(en_q, fa_q)):
        if set(source) != set(target):
            errors.append(f"{rel}: q{index} keys changed: {sorted(source)} -> {sorted(target)}")
        for field in ("stage", "correct", "id"):
            if field in source and source[field] != target.get(field):
                errors.append(f"{rel}: q{index} {field} changed: {source[field]!r} -> {target.get(field)!r}")
        if len(source.get("options", [])) != len(target.get("options", [])):
            errors.append(f"{rel}: q{index} option count changed")
            continue
        for label, en_value in strings(source):
            fa_value = target.get(label) if label in target else None
            if label.startswith("options["):
                option_index = int(label[8:-1])
                fa_value = target.get("options", [None])[option_index]
            if not isinstance(en_value, str) or not isinstance(fa_value, str):
                errors.append(f"{rel}: q{index} {label} is not a string")
                continue
            if not en_value.strip():
                if fa_value.strip():
                    errors.append(f"{rel}: q{index} {label} was empty in English but is not empty in fa")
                continue
            if is_technical(en_value):
                continue
            total += 1
            if PERSIAN.search(fa_value):
                translated += 1
            else:
                warnings.append(f"{rel}: q{index} {label} has no Persian text: {en_value!r} -> {fa_value!r}")
            if PLACEHOLDER.search(fa_value):
                errors.append(f"{rel}: q{index} {label} leaked a translation placeholder")
            for span in PROTECTED.findall(en_value):
                if span not in fa_value:
                    errors.append(f"{rel}: q{index} {label} lost protected span {span!r}")
    if total and translated * 2 < total:
        warnings.append(f"{rel}: only {translated}/{total} strings contain Persian text")
    return errors, warnings


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--missing", action="store_true", help="print quizzes with no Persian copy")
    args = ap.parse_args()

    en_files = sorted(EN_ROOT.rglob("quiz.json"))
    missing = [p for p in en_files if not (FA_ROOT / p.relative_to(EN_ROOT)).is_file()]
    present = [p for p in en_files if p not in set(missing)]
    errors: list[str] = []
    warnings: list[str] = []
    for en_path in present:
        errs, warns = validate(en_path, FA_ROOT / en_path.relative_to(EN_ROOT))
        errors.extend(errs)
        warnings.extend(warns)

    print(f"English quizzes: {len(en_files)} | Persian copies: {len(present)} | missing: {len(missing)}")
    print(f"schema/code errors: {len(errors)} | English-only string warnings: {len(warnings)}")
    for line in errors[:40]:
        print(f"  ERROR {line}")
    if len(errors) > 40:
        print(f"  ... {len(errors) - 40} more errors")
    for line in warnings[:12]:
        print(f"  WARN  {line}")
    if len(warnings) > 12:
        print(f"  ... {len(warnings) - 12} more warnings")
    if args.missing:
        for path in missing:
            print(path.relative_to(EN_ROOT))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
