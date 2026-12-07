#!/usr/bin/env python3
"""Invariant checks across every lesson directory.

Usage:
    python scripts/audit_lessons.py [--phase N] [--json] [--strict] [--write-baseline]

Rules L011 and above encode the lesson contract. Lessons that broke a rule
before it was enforced are listed in scripts/audit_lessons_baseline.json and
reported as baselined; new lessons must pass. A baselined lesson that now
passes must leave the baseline (rule B001), so the list only shrinks:
--write-baseline drops entries that now pass and never adds new ones.

Exit codes:
    0 — clean
    1 — issues found
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _lib import parse_frontmatter, script_spans

ROOT = Path(__file__).resolve().parent.parent
PHASES_DIR = ROOT / "phases"
BASELINE_PATH = Path(__file__).resolve().parent / "audit_lessons_baseline.json"
README_PATH = ROOT / "README.md"

LESSON_DIR_RE = re.compile(r"^[0-9]{2}-[a-z0-9][a-z0-9-]*[a-z0-9]$")
PHASE_DIR_RE = re.compile(r"^[0-9]{2}-[a-z0-9][a-z0-9-]*[a-z0-9]$")
MD_LINK_RE = re.compile(r"\[[^\]]*\]\(([^)\s#]+)(?:#[^)]*)?\)")
H1_RE = re.compile(r"^#\s+\S", re.MULTILINE)

CANONICAL_QUIZ_KEYS = {"stage", "question", "options", "correct", "explanation"}
LEGACY_QUIZ_KEYS = {"q", "choices", "answer"}
CODE_IGNORED_NAMES = {"README.md", "AGENTS.md", ".gitkeep", ".DS_Store"}
MIN_DOC_BYTES = 200
MAX_OPTIONS = 6
MIN_OPTIONS = 2

QUIZ_STAGES = {"pre": 1, "check": 3, "post": 2}
REQUIRED_FIELDS = ("Type", "Languages", "Prerequisites", "Time")
LESSON_TYPES = {"Learn", "Build", "Reference"}
NO_LANGUAGE = {"none", "n/a", "-", "no code"}
FIELD_RE = re.compile(r"^\*\*(?P<name>[A-Za-z ]+):\*\*\s*(?P<value>.+?)\s*$", re.MULTILINE)
MAIN_LANGUAGES = {".py": "Python", ".ts": "TypeScript", ".rs": "Rust", ".jl": "Julia", ".go": "Go", ".js": "JavaScript"}
OBJECTIVES_RE = re.compile(r"^## Learning Objectives[ \t]*\n(.*?)(?=^#{1,2} |\Z)", re.MULTILINE | re.DOTALL)
BULLET_RE = re.compile(r"^\s*(?:[-*]|\d+\.)\s+\S", re.MULTILINE)
MIN_OBJECTIVES, MAX_OBJECTIVES = 4, 6
BOX_DRAWING_RE = re.compile("[\u2500-\u257f]")
HEADING_EMOJI_RE = re.compile("^#+ .*[\U0001f300-\U0001faff\u2600-\u27bf]", re.MULTILINE)
SHELL_TAGS = {"bash", "sh", "shell", "zsh"}
FENCE_RE = re.compile(r"^(`{3,}|~{3,})(.*)$")
MIN_TESTS = 5
TS_IMPORT_RE = re.compile(r"""(?:^|[;{}])\s*(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|\b(?:require|import)\s*\(\s*['"]([^'"]+)['"]\s*\)""", re.MULTILINE)
JL_IMPORT_RE = re.compile(r"^\s*(?:using|import)\s+([\w., \t]+)", re.MULTILINE)
PYTHON_ALLOWED = {"numpy", "torch", "h5py", "zstandard", "safetensors", "__future__"} | set(sys.stdlib_module_names)
TS_ALLOWED = {"hono", "zod", "ws", "@hono/node-server"} | set(
    "assert async_hooks buffer child_process cluster console constants crypto dgram diagnostics_channel dns domain "
    "events fs http http2 https inspector module net os path perf_hooks process punycode querystring readline repl "
    "stream string_decoder sys timers tls trace_events tty url util v8 vm wasi worker_threads zlib test".split()
)
IMPORTABLE = {".py", ".pyi", ".so", ".ts", ".js", ".mjs", ".cjs", ".jl", ".json"}
JULIA_ALLOWED = {"Random", "Statistics", "LinearAlgebra", "Printf", "Base", "Core"}
OUTPUT_FIELDS = {
    "skill-": ("name", "description", "version", "phase", "lesson", "tags"),
    "prompt-": ("name", "description", "phase", "lesson"),
}


@dataclass
class Issue:
    rule: str
    lesson: str
    file: str
    message: str

    def to_dict(self) -> dict[str, str]:
        return {
            "rule": self.rule,
            "lesson": self.lesson,
            "file": self.file,
            "message": self.message,
        }


@dataclass
class Audit:
    lessons_checked: int = 0
    issues: list[Issue] = field(default_factory=list)
    baselined: list[Issue] = field(default_factory=list)

    def add(self, rule: str, lesson: Path, file: Path | None, message: str) -> None:
        rel_lesson = lesson.relative_to(ROOT).as_posix()
        rel_file = file.relative_to(ROOT).as_posix() if file else rel_lesson
        self.issues.append(Issue(rule, rel_lesson, rel_file, message))


def iter_lesson_dirs(phase_filter: int | None) -> Iterable[Path]:
    if not PHASES_DIR.is_dir():
        return
    for phase in sorted(PHASES_DIR.iterdir()):
        if not phase.is_dir():
            continue
        if not PHASE_DIR_RE.match(phase.name):
            continue
        if phase_filter is not None:
            try:
                phase_num = int(phase.name.split("-", 1)[0])
            except ValueError:
                continue
            if phase_num != phase_filter:
                continue
        for lesson in sorted(phase.iterdir()):
            if lesson.is_dir():
                yield lesson


def check_lesson_dir_pattern(audit: Audit, lesson: Path) -> bool:
    if not LESSON_DIR_RE.match(lesson.name):
        audit.add(
            "L001",
            lesson,
            None,
            f"lesson dir name does not match NN-slug pattern: {lesson.name!r}",
        )
        return False
    return True


def check_docs_en_md(audit: Audit, lesson: Path) -> str | None:
    doc = lesson / "docs" / "en.md"
    if not doc.is_file():
        audit.add("L002", lesson, doc, "missing docs/en.md")
        return None
    try:
        text = doc.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        audit.add("L002", lesson, doc, "docs/en.md is not valid UTF-8")
        return None
    if len(text.encode("utf-8")) < MIN_DOC_BYTES:
        audit.add(
            "L003",
            lesson,
            doc,
            f"docs/en.md shorter than {MIN_DOC_BYTES} bytes (got {len(text)})",
        )
    if not H1_RE.search(text):
        audit.add("L004", lesson, doc, "docs/en.md missing top-level H1")
    return text


def check_code_main(audit: Audit, lesson: Path) -> None:
    code_dir = lesson / "code"
    if not code_dir.is_dir():
        return
    for path in code_dir.rglob("*"):
        if path.is_file() and path.name not in CODE_IGNORED_NAMES:
            return
    audit.add("L005", lesson, code_dir, "code/ is empty (no source or config files)")


def check_quiz(audit: Audit, lesson: Path) -> None:
    quiz = lesson / "quiz.json"
    if not quiz.is_file():
        return
    try:
        raw = quiz.read_text(encoding="utf-8")
        data = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        audit.add("L006", lesson, quiz, f"quiz.json not valid JSON: {exc}")
        return
    if isinstance(data, list):
        questions = data
    elif isinstance(data, dict):
        questions = data.get("questions")
    else:
        questions = None
    if not isinstance(questions, list) or not questions:
        audit.add(
            "L006",
            lesson,
            quiz,
            "quiz.json must be a non-empty array or a dict with non-empty questions[]",
        )
        return
    for idx, q in enumerate(questions):
        if not isinstance(q, dict):
            audit.add("L006", lesson, quiz, f"question[{idx}] is not an object")
            continue
        legacy = LEGACY_QUIZ_KEYS & q.keys()
        if legacy:
            audit.add(
                "L007",
                lesson,
                quiz,
                f"question[{idx}] uses legacy schema keys {sorted(legacy)} "
                f"(canonical: {sorted(CANONICAL_QUIZ_KEYS)})",
            )
            continue
        missing = CANONICAL_QUIZ_KEYS - q.keys()
        if missing:
            audit.add(
                "L006",
                lesson,
                quiz,
                f"question[{idx}] missing keys {sorted(missing)}",
            )
            continue
        options = q.get("options")
        if not isinstance(options, list) or not (MIN_OPTIONS <= len(options) <= MAX_OPTIONS):
            audit.add(
                "L008",
                lesson,
                quiz,
                f"question[{idx}] options length must be {MIN_OPTIONS}..{MAX_OPTIONS} "
                f"(got {len(options) if isinstance(options, list) else type(options).__name__})",
            )
            continue
        correct = q.get("correct")
        if not isinstance(correct, int) or not (0 <= correct < len(options)):
            audit.add(
                "L009",
                lesson,
                quiz,
                f"question[{idx}] correct={correct!r} not a valid index in options[0..{len(options) - 1}]",
            )


def check_quiz_contract(audit: Audit, lesson: Path) -> None:
    quiz = lesson / "quiz.json"
    if not quiz.is_file():
        audit.add("L011", lesson, quiz, "missing quiz.json")
        return
    try:
        data = json.loads(quiz.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return
    if not isinstance(data, dict) or data.get("lesson") != lesson.name or not data.get("title"):
        audit.add("L013", lesson, quiz, f"quiz.json must be an object with lesson={lesson.name!r} and a title")
    questions = data.get("questions") if isinstance(data, dict) else data
    if not isinstance(questions, list):
        return
    stages: dict[str, int] = {}
    for question in questions:
        if isinstance(question, dict):
            stage = str(question.get("stage"))
            stages[stage] = stages.get(stage, 0) + 1
    if len(questions) != sum(QUIZ_STAGES.values()) or stages != QUIZ_STAGES:
        audit.add("L012", lesson, quiz, f"quiz needs 6 questions as 1 pre, 3 check, 2 post (got {len(questions)}: {stages})")


def main_languages(lesson: Path) -> set[str]:
    code = lesson / "code"
    if not code.is_dir():
        return set()
    return {MAIN_LANGUAGES[p.suffix] for p in code.glob("main.*") if p.suffix in MAIN_LANGUAGES}


def check_frontmatter(audit: Audit, lesson: Path, text: str, mains: set[str]) -> None:
    doc = lesson / "docs" / "en.md"
    fields = {m.group("name").strip(): m.group("value").strip() for m in FIELD_RE.finditer(text.split("\n## ", 1)[0])}
    missing = [name for name in REQUIRED_FIELDS if name not in fields]
    if missing:
        audit.add("L014", lesson, doc, f"missing frontmatter fields {missing}")
    if "Type" in fields and fields["Type"] not in LESSON_TYPES:
        audit.add("L015", lesson, doc, f"**Type:** must be one of {sorted(LESSON_TYPES)} (got {fields['Type']!r})")
    if "Languages" in fields:
        value = fields["Languages"]
        declared = set() if value.lower() in NO_LANGUAGE else {item.strip() for item in value.split(",") if item.strip()}
        if declared != mains:
            audit.add("L016", lesson, doc, f"**Languages:** {sorted(declared)} does not match code/main.* {sorted(mains)}")
    match = OBJECTIVES_RE.search(text)
    count = len(BULLET_RE.findall(match.group(1))) if match else 0
    if not MIN_OBJECTIVES <= count <= MAX_OBJECTIVES:
        audit.add("L020", lesson, doc, f"## Learning Objectives needs {MIN_OBJECTIVES}-{MAX_OBJECTIVES} bullets (got {count})")


def check_doc_markup(audit: Audit, lesson: Path, text: str) -> None:
    doc = lesson / "docs" / "en.md"
    fence: str | None = None
    tag = ""
    for number, line in enumerate(text.splitlines(), start=1):
        stripped = line.strip()
        marker = FENCE_RE.match(stripped)
        if fence is None and marker:
            fence, tag = marker.group(1), marker.group(2).strip().split(" ")[0]
            if not tag:
                audit.add("L017", lesson, doc, f"code fence at line {number} has no language tag")
            continue
        if fence is not None and marker and marker.group(1)[0] == fence[0] and len(marker.group(1)) >= len(fence) and not marker.group(2).strip():
            fence = None
            continue
        if fence is not None and tag in SHELL_TAGS and line.startswith("$ "):
            audit.add("L018", lesson, doc, f"line {number}: `$ ` prompt in a {tag} block; use a console block")
    if fence is not None:
        audit.add("L017", lesson, doc, "unclosed fenced code block")
    if BOX_DRAWING_RE.search(text):
        audit.add("L019", lesson, doc, "box-drawing characters; draw diagrams with Mermaid, SVG, or a figure fence")
    if HEADING_EMOJI_RE.search(text):
        audit.add("L026", lesson, doc, "emoji in a heading")
    for other in sorted((lesson / "docs").glob("*.md")):
        if other.name != "en.md":
            audit.add("L023", lesson, other, "translations live on the translations branch, not next to docs/en.md")


def count_tests(path: Path) -> int:
    try:
        tree = ast.parse(path.read_bytes())
    except (SyntaxError, ValueError):
        return 0
    return sum(isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name.startswith("test_") for node in ast.walk(tree))


def mask_script(text: str) -> str:
    masked = list(text)
    for kind, begin, end in script_spans(text):
        inner = range(begin + 1, end - 1) if kind == "string" else range(begin, end)
        for i in inner:
            if i < len(masked) and masked[i] != "\n":
                masked[i] = " " if kind == "comment" else "x"
    return "".join(masked)


def member_call(before: str) -> bool:
    before = before.rstrip()
    if not before.endswith(".") or before.endswith(".."):
        return False
    head = before[:-2] if before.endswith("?.") else before[:-1]
    head = head.rstrip()
    word = re.search(r"[\w$]+$", head)
    if word:
        return not word.group()[0].isdigit()
    return head.endswith((")", "]", "}", "!"))


def imported_modules(path: Path) -> set[str]:
    text = path.read_text(encoding="utf-8-sig", errors="replace")
    found: set[str] = set()
    if path.suffix == ".py":
        try:
            tree = ast.parse(text)
        except SyntaxError:
            return found
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                found.update(alias.name.split(".")[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom) and node.module and not node.level:
                found.add(node.module.split(".")[0])
    elif path.suffix == ".ts":
        masked = mask_script(text)
        for match in TS_IMPORT_RE.finditer(masked):
            group = 1 if match.group(1) else 2
            if group == 2 and member_call(masked[:match.start()]):
                continue
            spec = text[match.start(group):match.end(group)]
            if spec.startswith((".", "/", "node:")):
                continue
            parts = spec.split("/")
            found.add("/".join(parts[:2]) if spec.startswith("@") else parts[0])
    elif path.suffix == ".jl":
        for group in JL_IMPORT_RE.findall(text):
            for name in re.split(r"[,\s]+", group.split(":")[0]):
                if name and not name.startswith("."):
                    found.add(name.split(".")[0])
    return found


def check_code_contract(audit: Audit, lesson: Path, mains: set[str]) -> None:
    code = lesson / "code"
    if not code.is_dir():
        return
    if "Python" in mains:
        tests = code / "tests"
        count = sum(count_tests(p) for p in tests.rglob("test*.py")) if tests.is_dir() else 0
        if count < MIN_TESTS:
            audit.add("L021", lesson, tests, f"Python lesson needs {MIN_TESTS}+ tests in code/tests (found {count})")
    entries = list(code.rglob("*"))
    local = {p.stem for p in entries if p.suffix in IMPORTABLE} | {p.name for p in entries if p.is_dir()}
    allowed = {".py": PYTHON_ALLOWED, ".ts": TS_ALLOWED, ".jl": JULIA_ALLOWED}
    banned: set[str] = set()
    for path in sorted(entries):
        if path.suffix in allowed and path.is_file():
            banned |= {name for name in imported_modules(path) if name not in allowed[path.suffix] and name not in local}
    if banned:
        audit.add("L022", lesson, code, f"dependencies outside the allowlist: {sorted(banned)}")


def check_outputs(audit: Audit, lesson: Path) -> None:
    outputs = lesson / "outputs"
    if not outputs.is_dir():
        return
    for prefix, fields in OUTPUT_FIELDS.items():
        for path in sorted(outputs.glob(f"{prefix}*.md")):
            meta = parse_frontmatter(path.read_text(encoding="utf-8", errors="replace")) or {}
            missing = [name for name in fields if name not in meta]
            if missing:
                audit.add("L025", lesson, path, f"frontmatter missing {missing}")


def check_readme_link(audit: Audit, lesson: Path, readme: str) -> None:
    rel = lesson.relative_to(ROOT).as_posix()
    if f"]({rel}/)" not in readme and f"]({rel})" not in readme:
        audit.add("L024", lesson, README_PATH, f"README.md has no [Title]({rel}/) row")


def check_internal_links(audit: Audit, lesson: Path, text: str) -> None:
    doc = lesson / "docs" / "en.md"
    seen: set[str] = set()
    for match in MD_LINK_RE.finditer(text):
        href = match.group(1).strip()
        if href in seen:
            continue
        seen.add(href)
        if href.startswith(("http://", "https://", "mailto:", "data:")):
            continue
        if href.startswith("/"):
            target = ROOT / href.lstrip("/")
        else:
            target = (doc.parent / href).resolve()
        if not target.exists():
            audit.add("L010", lesson, doc, f"internal link does not resolve: {href!r}")


def audit_lesson(audit: Audit, lesson: Path, readme: str) -> None:
    audit.lessons_checked += 1
    if not check_lesson_dir_pattern(audit, lesson):
        return
    text = check_docs_en_md(audit, lesson)
    check_code_main(audit, lesson)
    check_quiz(audit, lesson)
    check_quiz_contract(audit, lesson)
    mains = main_languages(lesson)
    check_code_contract(audit, lesson, mains)
    check_outputs(audit, lesson)
    check_readme_link(audit, lesson, readme)
    if text is not None:
        check_internal_links(audit, lesson, text)
        check_frontmatter(audit, lesson, text, mains)
        check_doc_markup(audit, lesson, text)


def load_baseline() -> dict[str, list[str]]:
    if not BASELINE_PATH.is_file():
        return {}
    return json.loads(BASELINE_PATH.read_text(encoding="utf-8"))


def write_baseline(audit: Audit, baseline: dict[str, list[str]]) -> int:
    allowed = {(rule, lesson) for rule, lessons in baseline.items() for lesson in lessons}
    entries: dict[str, set[str]] = {}
    for issue in audit.issues:
        if (issue.rule, issue.lesson) in allowed:
            entries.setdefault(issue.rule, set()).add(issue.lesson)
    data = {rule: sorted(lessons) for rule, lessons in sorted(entries.items())}
    BASELINE_PATH.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    return sum(len(lessons) for lessons in data.values())


def apply_baseline(audit: Audit, baseline: dict[str, list[str]], checked: set[str]) -> None:
    allowed = {(rule, lesson) for rule, lessons in baseline.items() for lesson in lessons}
    seen = {(issue.rule, issue.lesson) for issue in audit.issues}
    audit.baselined = [issue for issue in audit.issues if (issue.rule, issue.lesson) in allowed]
    audit.issues = [issue for issue in audit.issues if (issue.rule, issue.lesson) not in allowed]
    for rule, lesson in sorted(allowed - seen):
        if lesson in checked:
            audit.issues.append(Issue("B001", lesson, BASELINE_PATH.relative_to(ROOT).as_posix(), f"{rule} now passes; remove it from the baseline with --write-baseline"))


def render_report(audit: Audit) -> str:
    by_rule: dict[str, int] = {}
    for issue in audit.issues:
        by_rule[issue.rule] = by_rule.get(issue.rule, 0) + 1
    lines = [
        f"audit_lessons.py — {audit.lessons_checked} lesson(s) checked, "
        f"{len(audit.issues)} issue(s), {len(audit.baselined)} baselined",
    ]
    if audit.issues:
        lines.append("")
        for issue in audit.issues:
            lines.append(f"  [{issue.rule}] {issue.file}: {issue.message}")
        lines.append("")
        lines.append("Summary by rule:")
        for rule in sorted(by_rule):
            lines.append(f"  {rule}: {by_rule[rule]}")
    return "\n".join(lines)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phase", type=int, default=None, help="restrict to a single phase number")
    parser.add_argument("--json", action="store_true", help="emit JSON report on stdout")
    parser.add_argument(
        "--strict",
        action="store_true",
        help="treat warnings as errors (currently equivalent to default; reserved)",
    )
    parser.add_argument("--write-baseline", action="store_true", help="drop baseline entries that now pass; never adds new ones")
    args = parser.parse_args(argv)

    audit = Audit()
    readme = README_PATH.read_text(encoding="utf-8") if README_PATH.is_file() else ""
    lessons = list(iter_lesson_dirs(args.phase))
    for lesson in lessons:
        audit_lesson(audit, lesson, readme)

    if args.write_baseline:
        if args.phase is not None:
            parser.error("--write-baseline needs the full lesson set; drop --phase")
        kept = write_baseline(audit, load_baseline())
        sys.stdout.write(f"wrote {BASELINE_PATH.relative_to(ROOT).as_posix()} with {kept} entries\n")
        return 0
    apply_baseline(audit, load_baseline(), {lesson.relative_to(ROOT).as_posix() for lesson in lessons})

    if args.json:
        json.dump(
            {
                "lessons_checked": audit.lessons_checked,
                "issues": [issue.to_dict() for issue in audit.issues],
                "baselined": len(audit.baselined),
            },
            sys.stdout,
            indent=2,
        )
        sys.stdout.write("\n")
    else:
        sys.stdout.write(render_report(audit) + "\n")

    return 1 if audit.issues else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
