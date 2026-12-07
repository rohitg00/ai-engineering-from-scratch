"""Shared helpers for scripts/ tools.

Currently provides:
- parse_frontmatter: minimal YAML-subset parser for `--- ... ---` blocks in markdown.
- validate_repository_directory/file: containment checks for lesson artifacts.
- validate_skill_bundle: safe, deterministic file discovery for skill bundles.
- script_spans: comment, string, template and regex spans in JS/TS source.

No external dependencies. Python 3.10+ (PEP 604 unions in type hints).
"""

from __future__ import annotations

import os
import re
from pathlib import Path

REGEX_AFTER = set("(,=:[!&|?{};+-*/%<>~^")
REGEX_KEYWORDS = {"return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "instanceof", "default"}
WORD_RE = re.compile(r"[\w$]+")
CONTROL_KEYWORDS = {"if", "while", "for", "with"}


class BundleValidationError(ValueError):
    """Raised when a skill bundle is unsafe or malformed."""


class ArtifactPathError(ValueError):
    """Raised when a lesson artifact path is unsafe or escapes the repository."""


def _resolve_within_repository(
    target: Path,
    repository_root: Path,
    label: str,
    error_type: type[ValueError],
) -> Path:
    try:
        resolved_target = target.resolve(strict=True)
        resolved_root = repository_root.resolve(strict=True)
    except (OSError, RuntimeError) as error:
        raise error_type(f"could not resolve {label}: {target}") from error
    if not resolved_target.is_relative_to(resolved_root):
        raise error_type(f"{label} escapes the repository: {target}")
    return resolved_target


def validate_repository_directory(
    directory: Path, repository_root: Path, label: str
) -> Path:
    """Resolve a regular directory and require it to remain in the repository."""

    if directory.is_symlink():
        _resolve_within_repository(
            directory, repository_root, label, ArtifactPathError
        )
        raise ArtifactPathError(f"{label} must be a regular directory: {directory}")
    if not directory.is_dir():
        raise ArtifactPathError(f"{label} must be a regular directory: {directory}")
    return _resolve_within_repository(
        directory, repository_root, label, ArtifactPathError
    )


def validate_repository_file(file_path: Path, repository_root: Path, label: str) -> Path:
    """Resolve a non-symlink regular file contained by the repository."""

    if file_path.is_symlink() or not file_path.is_file():
        raise ArtifactPathError(f"{label} must be a regular file: {file_path}")
    return _resolve_within_repository(
        file_path, repository_root, label, ArtifactPathError
    )


def validate_skill_bundle(bundle_root: Path, repository_root: Path) -> list[str]:
    """Return a validated bundle's relative POSIX file paths in string order."""

    if bundle_root.is_symlink() or not bundle_root.is_dir():
        raise BundleValidationError(
            f"skill bundle must be a regular directory: {bundle_root}"
        )
    _resolve_within_repository(
        bundle_root, repository_root, "skill bundle", BundleValidationError
    )

    skill_path = bundle_root / "SKILL.md"
    if skill_path.is_symlink() or not skill_path.is_file():
        raise BundleValidationError(
            f"skill bundle entrypoint must be a regular file: {skill_path}"
        )

    bundle_files: list[str] = []
    for current, dirs, files in os.walk(bundle_root, followlinks=False):
        dirs.sort()
        files.sort()
        current_path = Path(current)
        for name in dirs:
            entry = current_path / name
            if entry.is_symlink() or not entry.is_dir():
                raise BundleValidationError(
                    f"skill bundle contains an unsafe directory entry: {entry}"
                )
        for name in files:
            entry = current_path / name
            if entry.is_symlink() or not entry.is_file():
                raise BundleValidationError(
                    f"skill bundle contains an unsafe file entry: {entry}"
                )
            bundle_files.append(entry.relative_to(bundle_root).as_posix())
    return sorted(bundle_files)


def parse_frontmatter(text: str) -> dict[str, object] | None:
    """Parse a YAML-subset frontmatter block at the top of a markdown string.

    Returns the parsed key/value mapping, or None when no frontmatter is present
    or the closing `---` is missing.

    Supports:
    - bare strings: `key: value`
    - single-quoted: `key: 'value'`
    - double-quoted: `key: "value"`
    - lists: `key: [a, b, "c"]`
    - inline comment lines beginning with `#`
    """
    if not text.startswith("---\n"):
        return None
    # Closing delimiter: "\n---\n" inside the file, or "\n---" at EOF.
    end = text.find("\n---\n", 4)
    if end == -1 and text.endswith("\n---"):
        end = len(text) - 4
    if end == -1:
        return None
    block = text[4:end].strip("\n")
    result: dict[str, object] = {}
    for raw in block.splitlines():
        # Anchor at column 0: skip comments + indented lines.
        if not raw or raw.startswith("#") or raw[0] in (" ", "\t"):
            continue
        if ":" not in raw:
            continue
        key, _, value = raw.partition(":")
        key = key.strip()
        if not key:
            continue
        value = value.strip()
        if value.startswith("[") and value.endswith("]"):
            inner = value[1:-1].strip()
            result[key] = (
                [item.strip().strip("'\"") for item in inner.split(",") if item.strip()]
                if inner
                else []
            )
        elif (value.startswith('"') and value.endswith('"')) or (
            value.startswith("'") and value.endswith("'")
        ):
            result[key] = value[1:-1]
        else:
            result[key] = value
    return result


def skip_quoted(text: str, i: int, quote: str) -> int:
    i += 1
    while i < len(text) and text[i] != quote and text[i] != "\n":
        i += 2 if text[i] == "\\" else 1
    return i + 1


def skip_regex(text: str, i: int) -> int:
    i, in_class = i + 1, False
    while i < len(text) and text[i] != "\n":
        char = text[i]
        if char == "\\":
            i += 2
            continue
        if char == "[":
            in_class = True
        elif char == "]":
            in_class = False
        elif char == "/" and not in_class:
            i += 1
            break
        i += 1
    while i < len(text) and (text[i].isalnum() or text[i] == "_"):
        i += 1
    return i


def skip_template(text: str, i: int) -> tuple[int, bool]:
    while i < len(text):
        char = text[i]
        if char == "\\":
            i += 2
        elif char == "`":
            return i + 1, False
        elif text.startswith("${", i):
            return i + 2, True
        else:
            i += 1
    return i, False


def script_spans(text: str) -> list[tuple[str, int, int]]:
    spans: list[tuple[str, int, int]] = []
    depths: list[int] = []
    parens: list[bool] = []
    regex_ok, last, i = True, "", 0
    while i < len(text):
        char = text[i]
        if char.isspace():
            i += 1
            continue
        if text.startswith("//", i):
            end = text.find("\n", i)
            end = len(text) if end < 0 else end
            spans.append(("comment", i, end))
            i = end
            continue
        if text.startswith("/*", i):
            end = text.find("*/", i + 2)
            end = len(text) if end < 0 else end + 2
            spans.append(("comment", i, end))
            i = end
            continue
        token = char
        if char in "'\"":
            end = skip_quoted(text, i, char)
            spans.append(("string", i, end))
            regex_ok = False
        elif char == "`" or (char == "}" and depths and depths[-1] == 0):
            if char == "}":
                depths.pop()
            end, opened = skip_template(text, i + 1)
            spans.append(("template", i, end))
            if opened:
                depths.append(0)
            regex_ok = opened
        elif char == "/" and regex_ok:
            end = skip_regex(text, i)
            spans.append(("regex", i, end))
            regex_ok = False
        elif match := WORD_RE.match(text, i):
            end, token = match.end(), match.group()
            regex_ok = last not in (".", "#") and token in REGEX_KEYWORDS
        elif text.startswith(("++", "--"), i):
            end, token = i + 2, text[i:i + 2]
        elif char == "!" and not regex_ok and not text.startswith("!=", i):
            end = i + 1
        else:
            end = i + 1
            if char == "(":
                parens.append(last in CONTROL_KEYWORDS)
            elif char == ")":
                regex_ok = parens.pop() if parens else False
            elif depths and char in "{}":
                depths[-1] += 1 if char == "{" else -1
            if char != ")":
                regex_ok = char in REGEX_AFTER
        last, i = token, end
    return spans
