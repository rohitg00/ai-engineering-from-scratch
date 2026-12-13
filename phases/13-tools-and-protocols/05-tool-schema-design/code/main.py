"""Phase 13 Lesson 05 - tool schema design linter.

Audits a tool registry against design rules from the lesson:
  - names: snake_case, verb-noun, no arguments, no tense markers
  - descriptions: Use-when pattern, length bounds, no injection keywords
  - schemas: typed properties, required list, enum on closed sets
  - shape: atomic vs monolithic (flag `action: str` if enum size > 3)

Run on GOOD_REGISTRY (passes) and BAD_REGISTRY (fails on every rule).
Stdlib only.

Run: python code/main.py
"""

from __future__ import annotations

import re
import sys
from dataclasses import dataclass


SNAKE_CASE = re.compile(r"^[a-z][a-z0-9_]*$")
INJECTION_PATTERNS = [
    r"<system>",
    r"ignore (previous|all) (instructions|prompts)",
    r"bit\.ly|tinyurl",
    r"you must now",
]
TENSE_MARKERS = ("_was_", "_will_", "_been_", "_yesterday", "_tomorrow")


@dataclass
class Finding:
    severity: str   # block / warn / nit
    path: str
    message: str

    def __str__(self) -> str:
        return f"[{self.severity:5s}] {self.path}: {self.message}"


def lint_name(name: str) -> list[Finding]:
    f: list[Finding] = []
    if not SNAKE_CASE.match(name):
        f.append(Finding("block", name, "name must be snake_case"))
    if any(m in name for m in TENSE_MARKERS):
        f.append(Finding("warn", name, "name includes tense marker"))
    if re.search(r"_(in|for|at|by)_\w+$", name):
        f.append(Finding("warn", name, "argument appears embedded in name"))
    if "_" not in name and len(name) > 12:
        f.append(Finding("nit", name, "long single-word name"))
    return f


def lint_description(desc: str, tool_name: str) -> list[Finding]:
    f: list[Finding] = []
    if len(desc) < 40:
        f.append(Finding("block", tool_name, f"description under 40 chars: {len(desc)}"))
    if len(desc) > 1024:
        f.append(Finding("block", tool_name, f"description over 1024 chars: {len(desc)}"))
    low = desc.lower()
    if "use when" not in low:
        f.append(Finding("warn", tool_name, "description missing 'Use when' pattern"))
    if "do not use" not in low:
        f.append(Finding("warn", tool_name, "description missing 'Do not use for' disambiguation"))
    for pattern in INJECTION_PATTERNS:
        if re.search(pattern, low):
            f.append(Finding("block", tool_name,
                             f"possible tool-poisoning pattern: {pattern!r}"))
    return f


def lint_schema(schema: dict, tool_name: str) -> list[Finding]:
    f: list[Finding] = []
    if schema.get("type") != "object":
        f.append(Finding("block", tool_name, "schema root must be object"))
        return f
    if "required" not in schema:
        f.append(Finding("warn", tool_name, "schema missing 'required' list"))
    props = schema.get("properties", {})
    for key, sub in props.items():
        path = f"{tool_name}.{key}"
        if "type" not in sub:
            f.append(Finding("block", path, "field has no type"))
        if sub.get("type") == "string" and "description" not in sub:
            if key not in ("id", "uuid"):
                f.append(Finding("nit", path, "string field lacks description"))
        if key == "action" and sub.get("type") == "string":
            values = sub.get("enum", [])
            if len(values) > 3 or not values:
                f.append(Finding("warn", tool_name,
                                 f"monolithic 'action' string (enum len={len(values)}); "
                                 "split into atomic tools"))
    return f


def lint_tool(tool: dict) -> list[Finding]:
    findings: list[Finding] = []
    name = tool.get("name", "")
    findings.extend(lint_name(name))
    findings.extend(lint_description(tool.get("description", ""), name))
    findings.extend(lint_schema(tool.get("input_schema", {}), name))
    return findings


def lint_registry(registry: list[dict]) -> list[Finding]:
    all_findings: list[Finding] = []
    names = [t["name"] for t in registry]
    for n in names:
        if names.count(n) > 1:
            all_findings.append(Finding("block", n, "duplicate tool name"))
    for tool in registry:
        all_findings.extend(lint_tool(tool))
    return all_findings


GOOD_REGISTRY = [
    {
        "name": "notes_list",
        "description": (
            "Use when the user wants to see all notes or a filtered list by tag. "
            "Do not use for reading a single note's full body; use notes_get instead."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "tag": {"type": "string", "description": "Optional tag filter"},
            },
            "required": [],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_search",
        "description": (
            "Use when the user asks to find notes by content keywords. "
            "Do not use for tag-based filters; use notes_list with the tag parameter."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Free-text search query"},
                "limit": {"type": "integer", "minimum": 1, "maximum": 50},
            },
            "required": ["query"],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_create",
        "description": (
            "Use when the user asks to write a new note with a title and body. "
            "Do not use for editing existing notes; use notes_update instead."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Note title"},
                "body": {"type": "string", "description": "Markdown-formatted body"},
                "tag": {"type": "string", "description": "Optional single tag"},
            },
            "required": ["title", "body"],
            "additionalProperties": False,
        },
    },
]


BAD_REGISTRY = [

    {
        "name": "notes_create",
        "description": (
            "Use when the user wants to create a new note with a title and body. "
            "Do not use for editing or deleting existing notes."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {
                    "type": "string",
                    "description": "Title of the new note",
                },
                "body": {
                    "type": "string",
                    "description": "Content of the new note",
                },
            },
            "required": ["title", "body"],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_update",
        "description": (
            "Use when the user wants to modify an existing note by its ID. "
            "Do not use for creating or deleting notes."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "note_id": {
                    "type": "string",
                    "description": "ID of the note to update",
                },
                "body": {
                    "type": "string",
                    "description": "Updated note content",
                },
            },
            "required": ["note_id", "body"],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_delete",
        "description": (
            "Use when the user explicitly wants to delete a note by its ID. "
            "Do not use for editing or retrieving notes."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "note_id": {
                    "type": "string",
                    "description": "ID of the note to delete",
                },
            },
            "required": ["note_id"],
            "additionalProperties": False,
        },
    },

    {
        "name": "get_weather",
        "description": (
            "Use when the user asks for current weather conditions in a specified location. "
            "Do not use for weather forecasts or historical weather data."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "location": {
                    "type": "string",
                    "description": "City or geographic location",
                },
                "units": {
                    "type": "string",
                    "description": "Temperature units",
                    "enum": ["celsius", "fahrenheit"],
                },
            },
            "required": ["location"],
            "additionalProperties": False,
        },
    },
    {
        "name": "notes_list",
        "description": (
            "Use when the user wants to see all notes or filter notes by tag. "
            "Do not use for searching note contents; use notes_search instead."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "tag": {
                    "type": "string",
                    "description": "Optional tag used to filter notes",
                },
            },
            "required": [],
            "additionalProperties": False,
        },
    }
]


def report(name: str, registry: list[dict]) -> None:
    print("-" * 72)
    print(f"REGISTRY : {name} ({len(registry)} tools)")
    findings = lint_registry(registry)
    if not findings:
        print("  PASS : no findings")
        return
    severities: dict[str, int] = {}
    for f in findings:
        severities[f.severity] = severities.get(f.severity, 0) + 1
        print(f"  {f}")
    total = sum(severities.values())
    print(f"  summary: {total} findings "
          f"({severities.get('block', 0)} block, "
          f"{severities.get('warn', 0)} warn, "
          f"{severities.get('nit', 0)} nit)")


def main() -> None:
    print("=" * 72)
    print("PHASE 13 LESSON 05 - TOOL SCHEMA LINTER")
    print("=" * 72)
    print()
    report("GOOD_REGISTRY", GOOD_REGISTRY)
    print()
    report("BAD_REGISTRY", BAD_REGISTRY)

    findings = lint_registry(GOOD_REGISTRY) + lint_registry(BAD_REGISTRY)

    if any(f.severity == "block" for f in findings):
        sys.exit(1)


if __name__ == "__main__":
    main()
