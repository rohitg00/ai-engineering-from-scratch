#!/usr/bin/env python3
"""Pull request hygiene: commit subjects, build output, and new code comments.

Usage:
    python3 scripts/check_pr_hygiene.py --base origin/main

Every non-merge commit between the base and HEAD needs a conventional subject
of at most 72 characters. The changes since the merge base, committed or still
in the working tree, must not carry build output:

- site/data.js, which CI rebuilds on main, or catalog.json and
  package-lock.json, which are never tracked;
- a changed GENERATED:LESSON-DISCOVERY, CERTIFICATION-DISCOVERY,
  GLOSSARY-JSONLD or GLOSSARY-INDEX block (site/build.js) or STATS block
  (README files);
- the agent meta tags and directive that site/build-search.js injects into
  site/*.html at deploy time.

New comment lines in .py, .js and .ts files under scripts/, site/ and
phases/*/*/code/ fail. Lesson code may keep the header comment block at the
top of the file. Shebangs, encoding lines and tool directives such as noqa
are not comments.
"""

from __future__ import annotations

import argparse
import io
import os
import re
import subprocess
import sys
import tokenize
from pathlib import Path

SUBJECT_RE = re.compile(r"^(feat|fix|docs|chore|refactor|test|perf|ci|build|style|revert)(\([^()\s]+\))?!?: \S")
MAX_SUBJECT = 72
CI_OWNED = {"site/data.js"}
NEVER_TRACKED = {"catalog.json", "package-lock.json"}
BUILD_BLOCKS = ("LESSON-DISCOVERY", "CERTIFICATION-DISCOVERY", "GLOSSARY-JSONLD", "GLOSSARY-INDEX")
BLOCK_RE = re.compile(r"<!-- GENERATED:(" + "|".join(BUILD_BLOCKS) + r"):START -->(.*?)<!-- GENERATED:\1:END -->", re.S)
STATS_RE = re.compile(r"<!-- STATS:START.*?<!-- STATS:END -->", re.S)
INJECTED_RE = re.compile(r'<meta name="agent:|data-agent-directive')
CODE_SUFFIXES = {".py", ".js", ".ts"}
DIRECTIVE_RE = re.compile(r"^(#|//|/\*)\s*(noqa|type:|pragma|pylint:|eslint|@ts-|istanbul|c8 |prettier-ignore)")
ENCODING_RE = re.compile(r"^#.*coding[:=]")
HUNK_RE = re.compile(r"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,\d+)? @@")


def subject_problem(subject: str) -> str | None:
    if len(subject) > MAX_SUBJECT:
        return f"subject is {len(subject)} characters, limit {MAX_SUBJECT}"
    if not SUBJECT_RE.match(subject):
        return "subject is not a conventional commit, e.g. feat(phase-NN/MM): <slug>"
    return None


def path_problem(path: str) -> str | None:
    if path in CI_OWNED:
        return "CI rebuilds this file on main; restore it with git checkout"
    if path.rsplit("/", 1)[-1] in NEVER_TRACKED:
        return "generated file; never commit it"
    return None


def generated_blocks(text: str) -> dict[str, str]:
    blocks = dict(BLOCK_RE.findall(text))
    stats = STATS_RE.findall(text)
    if stats:
        blocks["STATS"] = "\n".join(stats)
    return blocks


def generated_block_problems(path: str, old: str, new: str) -> list[str]:
    before, after = generated_blocks(old), generated_blocks(new)
    changed = sorted(name for name in before.keys() & after.keys() if before[name] != after[name])
    return [f"{path}: {name} block is build output; restore it with git checkout" for name in changed]


def injected_problems(path: str, added: dict[int, str]) -> list[str]:
    if not (path.startswith("site/") and path.endswith(".html")):
        return []
    lines = [number for number, text in added.items() if INJECTED_RE.search(text)]
    if not lines:
        return []
    return [f"{path}:{min(lines)}: agent markup is injected by site/build-search.js at deploy; restore the file"]


def is_lesson_code(path: str) -> bool:
    parts = path.split("/")
    return len(parts) > 4 and parts[0] == "phases" and parts[3] == "code"


def in_comment_scope(path: str) -> bool:
    if Path(path).suffix not in CODE_SUFFIXES or path in CI_OWNED:
        return False
    return path.startswith(("scripts/", "site/")) or is_lesson_code(path)


def python_comments(text: str) -> dict[int, str]:
    try:
        tokens = list(tokenize.generate_tokens(io.StringIO(text).readline))
    except (tokenize.TokenError, IndentationError, SyntaxError):
        return {n: line.strip() for n, line in enumerate(text.splitlines(), 1) if line.lstrip().startswith("#")}
    return {token.start[0]: token.string for token in tokens if token.type == tokenize.COMMENT}


def script_comments(text: str) -> dict[int, str]:
    comments, in_block = {}, False
    for number, line in enumerate(text.splitlines(), 1):
        stripped = line.strip()
        if in_block:
            comments[number] = stripped
            in_block = "*/" not in stripped
        elif stripped.startswith(("//", "/*")):
            comments[number] = stripped
            in_block = stripped.startswith("/*") and "*/" not in stripped[2:]
    return comments


def header_lines(source: list[str], comments: dict[int, str]) -> set[int]:
    header = set()
    for number, line in enumerate(source, 1):
        if number in comments and line.strip() == comments[number]:
            header.add(number)
        elif line.strip():
            break
    return header


def comment_lines(path: str, text: str) -> set[int]:
    source = text.splitlines()
    comments = python_comments(text) if path.endswith(".py") else script_comments(text)
    exempt = {n for n, comment in comments.items() if DIRECTIVE_RE.match(comment)}
    if source and source[0].startswith("#!"):
        exempt.add(1)
    exempt |= {n for n in (1, 2) if n <= len(source) and ENCODING_RE.match(source[n - 1])}
    if is_lesson_code(path):
        exempt |= header_lines(source, comments)
    return set(comments) - exempt


Hunk = tuple[set[int], dict[int, str]]


def comment_problems(path: str, old: str, new: str, hunks: list[Hunk]) -> list[str]:
    if not in_comment_scope(path):
        return []
    hint = "lesson code keeps only its header comment" if is_lesson_code(path) else "explain in the docs or the commit body"
    before, after = comment_lines(path, old), comment_lines(path, new)
    problems = []
    for removed, added in hunks:
        replaced = len(removed & before)
        for number in sorted(after & set(added))[replaced:]:
            problems.append(f"{path}:{number}: new code comment; {hint}")
    return problems


def added_lines(hunks: list[Hunk]) -> dict[int, str]:
    return {number: text for _, added in hunks for number, text in added.items()}


def git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


def git_lines(*args: str) -> list[str]:
    return [line for line in git(*args).splitlines() if line.strip()]


def diff_hunks(base: str) -> dict[str, list[Hunk]]:
    hunks: dict[str, list[Hunk]] = {}
    path, number = None, 0
    for line in git("diff", "-U0", "--no-color", "--no-ext-diff", "--diff-filter=AMR", base).splitlines():
        if line.startswith("+++ "):
            path = line[6:] if line.startswith("+++ b/") else None
            if path:
                hunks.setdefault(path, [])
        elif path and (match := HUNK_RE.match(line)):
            start, count = int(match.group(1)), int(match.group(2) or 1)
            hunks[path].append((set(range(start, start + count)), {}))
            number = int(match.group(3))
        elif path and line.startswith("+") and hunks[path]:
            hunks[path][-1][1][number] = line[1:]
            number += 1
    return hunks


def read_text(path: str) -> str | None:
    try:
        return Path(path).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def base_text(base: str, path: str) -> str:
    result = subprocess.run(["git", "show", f"{base}:{path}"], capture_output=True)
    return result.stdout.decode("utf-8", "replace") if result.returncode == 0 else ""


def change_problems(base: str) -> list[str]:
    problems = []
    hunks = diff_hunks(base)
    for path in git_lines("ls-files", "--others", "--exclude-standard"):
        text = read_text(path)
        if text is not None:
            hunks[path] = [(set(), dict(enumerate(text.splitlines(), 1)))]
    for path in sorted(hunks):
        problem = path_problem(path)
        if problem:
            problems.append(f"{path}: {problem}")
            continue
        new = read_text(path)
        if new is None:
            continue
        old = base_text(base, path)
        if path.endswith((".html", ".md")):
            problems += generated_block_problems(path, old, new)
        problems += injected_problems(path, added_lines(hunks[path]))
        problems += comment_problems(path, old, new, hunks[path])
    return problems


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base", required=True)
    args = parser.parse_args(argv)
    os.chdir(git("rev-parse", "--show-toplevel").strip())
    problems = []
    for line in git_lines("log", "--no-merges", "--format=%h %s", f"{args.base}..HEAD"):
        sha, _, subject = line.partition(" ")
        problem = subject_problem(subject)
        if problem:
            problems.append(f"{sha} {subject!r}: {problem}")
    merge_base = git("merge-base", args.base, "HEAD").strip()
    problems += change_problems(merge_base)
    for problem in problems:
        print(problem)
    print(f"check_pr_hygiene.py: {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
