#!/usr/bin/env python3
"""Repository rules that AGENTS.md and CONTRIBUTING.md state and CI enforces."""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import audit_lessons
import check_pr_hygiene


def tracked() -> list[str]:
    out = subprocess.run(["git", "ls-files"], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return out.splitlines()


class TrackedFiles(unittest.TestCase):
    def test_generated_files_are_not_tracked(self):
        names = {"package-lock.json", "catalog.json"}
        self.assertEqual([path for path in tracked() if path.rsplit("/", 1)[-1] in names], [])

    def test_lesson_translations_stay_off_main(self):
        self.assertEqual([path for path in tracked() if path.startswith("i18n/") and "/phases/" in path], [])

    def test_og_fonts_never_build_in_ci_or_deploy(self):
        surfaces = sorted((ROOT / ".github" / "workflows").glob("*.yml")) + [ROOT / "vercel.json", ROOT / "package.json"]
        users = [path.name for path in surfaces if path.is_file() and "build-og-fonts" in path.read_text(encoding="utf-8")]
        self.assertEqual(users, [])


class PullRequestHygiene(unittest.TestCase):
    def test_conventional_subjects_pass(self):
        for subject in ("feat(phase-03/07): add dropout", "fix(site): restore copy button", "chore: bump"):
            self.assertIsNone(check_pr_hygiene.subject_problem(subject), subject)

    def test_bad_subjects_fail(self):
        for subject in ("Update README.md", "feat add lesson", "feat(site): " + "x" * 70):
            self.assertIsNotNone(check_pr_hygiene.subject_problem(subject), subject)

    def test_ci_owned_and_generated_paths_fail(self):
        for path in ("site/data.js", "catalog.json", "site/package-lock.json"):
            self.assertIsNotNone(check_pr_hygiene.path_problem(path), path)
        self.assertIsNone(check_pr_hygiene.path_problem("site/build.js"))


GOOD_DOC = """# Dropout

> Turn neurons off to stop co-adaptation.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~60 minutes

## Learning Objectives
- Implement dropout
- Scale activations at train time
- Compare train and eval modes
- Measure overfitting

## Build It

```python
print(1)
```
"""


def quiz(slug: str, stages: list[str]) -> str:
    questions = [{"stage": s, "question": "q", "options": ["a", "b", "c", "d"], "correct": i % 4, "explanation": "e"} for i, s in enumerate(stages)]
    return json.dumps({"lesson": slug, "title": "Dropout", "questions": questions})


class LessonContract(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.saved = (audit_lessons.ROOT, audit_lessons.PHASES_DIR, audit_lessons.BASELINE_PATH, audit_lessons.README_PATH)
        audit_lessons.ROOT = root
        audit_lessons.PHASES_DIR = root / "phases"
        audit_lessons.BASELINE_PATH = root / "baseline.json"
        audit_lessons.README_PATH = root / "README.md"
        self.lesson = root / "phases" / "03-deep-learning-core" / "07-dropout"
        (self.lesson / "docs").mkdir(parents=True)
        (self.lesson / "code" / "tests").mkdir(parents=True)
        (self.lesson / "docs" / "en.md").write_text(GOOD_DOC, encoding="utf-8")
        (self.lesson / "code" / "main.py").write_text("import json\nimport numpy\n", encoding="utf-8")
        tests = "".join(f"    def test_{i}(self):\n        pass\n" for i in range(5))
        (self.lesson / "code" / "tests" / "test_main.py").write_text("import unittest\nclass T(unittest.TestCase):\n" + tests, encoding="utf-8")
        (self.lesson / "quiz.json").write_text(quiz("07-dropout", ["pre", "check", "check", "check", "post", "post"]), encoding="utf-8")
        (root / "README.md").write_text("| 07 | [Dropout](phases/03-deep-learning-core/07-dropout/) | Build | Python |\n", encoding="utf-8")

    def tearDown(self):
        audit_lessons.ROOT, audit_lessons.PHASES_DIR, audit_lessons.BASELINE_PATH, audit_lessons.README_PATH = self.saved
        self.tmp.cleanup()

    def rules(self) -> list[str]:
        audit = audit_lessons.Audit()
        readme = audit_lessons.README_PATH.read_text(encoding="utf-8")
        for lesson in audit_lessons.iter_lesson_dirs(None):
            audit_lessons.audit_lesson(audit, lesson, readme)
        return sorted({issue.rule for issue in audit.issues})

    def test_compliant_lesson_passes(self):
        self.assertEqual(self.rules(), [])

    def test_each_broken_rule_is_reported(self):
        doc = GOOD_DOC.replace("**Type:** Build", "**Type:** Build + Learn").replace("**Time:** ~60 minutes\n", "")
        doc = doc.replace("```python", "```").replace("- Measure overfitting\n", "") + "\n## Diagram\n\n```text\n┌─┐\n```\n\n```bash\n$ python3 main.py\n```\n\n## Done \u2705\n"
        (self.lesson / "docs" / "en.md").write_text(doc, encoding="utf-8")
        (self.lesson / "docs" / "zh.md").write_text("# x\n", encoding="utf-8")
        (self.lesson / "code" / "main.py").write_text("import pandas\n", encoding="utf-8")
        (self.lesson / "code" / "main.ts").write_text("import express from 'express';\nimport { readFileSync } from 'node:fs';\n", encoding="utf-8")
        (self.lesson / "code" / "tests" / "test_main.py").write_text("def test_one():\n    pass\n", encoding="utf-8")
        (self.lesson / "quiz.json").write_text(quiz("dropout", ["pre", "pre", "check", "post", "post"]), encoding="utf-8")
        (self.lesson / "outputs").mkdir()
        (self.lesson / "outputs" / "skill-dropout.md").write_text("---\nname: dropout\n---\n", encoding="utf-8")
        audit_lessons.README_PATH.write_text("Dropout\n", encoding="utf-8")
        self.assertEqual(self.rules(), ["L012", "L013", "L014", "L015", "L016", "L017", "L018", "L019", "L020", "L021", "L022", "L023", "L024", "L025", "L026"])

    def test_missing_quiz_is_reported(self):
        (self.lesson / "quiz.json").unlink()
        self.assertEqual(self.rules(), ["L011"])

    def test_baseline_suppresses_old_issues_and_flags_fixed_ones(self):
        (self.lesson / "quiz.json").unlink()
        audit_lessons.BASELINE_PATH.write_text(json.dumps({"L011": ["phases/03-deep-learning-core/07-dropout"], "L021": ["phases/03-deep-learning-core/07-dropout"]}), encoding="utf-8")
        self.assertEqual(audit_lessons.main([]), 1)
        audit_lessons.BASELINE_PATH.write_text(json.dumps({"L011": ["phases/03-deep-learning-core/07-dropout"]}), encoding="utf-8")
        self.assertEqual(audit_lessons.main([]), 0)


if __name__ == "__main__":
    unittest.main()
