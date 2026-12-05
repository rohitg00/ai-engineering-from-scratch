#!/usr/bin/env python3
"""Pull request hygiene: commit subjects and files CI owns.

Usage:
    python3 scripts/check_pr_hygiene.py --base origin/main

Every non-merge commit between the base and HEAD needs a conventional subject
of at most 72 characters. The diff must not touch files that CI generates or
that are never tracked: site/data.js, catalog.json, package-lock.json.
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys

SUBJECT_RE = re.compile(r"^(feat|fix|docs|chore|refactor|test|perf|ci|build|style|revert)(\([^()\s]+\))?!?: \S")
MAX_SUBJECT = 72
CI_OWNED = {"site/data.js"}
NEVER_TRACKED = {"catalog.json", "package-lock.json"}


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


def git(*args: str) -> list[str]:
    out = subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout
    return [line for line in out.splitlines() if line.strip()]


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True)
    args = parser.parse_args(argv)
    problems = []
    for line in git("log", "--no-merges", "--format=%h %s", f"{args.base}..HEAD"):
        sha, _, subject = line.partition(" ")
        problem = subject_problem(subject)
        if problem:
            problems.append(f"{sha} {subject!r}: {problem}")
    for path in git("diff", "--name-only", "--diff-filter=AMR", f"{args.base}...HEAD"):
        problem = path_problem(path)
        if problem:
            problems.append(f"{path}: {problem}")
    for problem in problems:
        print(problem)
    print(f"check_pr_hygiene.py: {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
