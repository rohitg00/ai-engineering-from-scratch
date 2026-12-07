#!/usr/bin/env python3
"""Repository rules that CI enforces and AGENTS.md points to."""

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

    def test_rebuilt_generated_blocks_fail(self):
        block = "<p>x</p>\n<!-- GENERATED:LESSON-DISCOVERY:START -->\n{}\n<!-- GENERATED:LESSON-DISCOVERY:END -->\n"
        old, new = block.format("<tr>Python</tr>"), block.format("<tr>Python, Julia</tr>")
        self.assertEqual(len(check_pr_hygiene.generated_block_problems("site/catalog.html", old, new)), 1)
        self.assertEqual(check_pr_hygiene.generated_block_problems("site/catalog.html", old, old.replace("<p>x", "<p>y")), [])
        stats = "<!-- STATS:START (generated) -->\n<b>{}</b> readers\n<!-- STATS:END -->\n"
        self.assertEqual(len(check_pr_hygiene.generated_block_problems("README.md", stats.format(1), stats.format(2))), 1)
        self.assertEqual(len(check_pr_hygiene.generated_block_problems("site/catalog.html", "<p>x</p>\n", old)), 1)
        self.assertEqual(check_pr_hygiene.generated_block_problems("site/catalog.html", old, "<p>x</p>\n"), [])

    def test_deploy_injected_agent_markup_fails(self):
        added = {7: '  <meta name="agent:method" content="GET">', 9: "<body><div data-agent-directive>"}
        self.assertEqual(len(check_pr_hygiene.injected_problems("site/privacy.html", added)), 1)
        self.assertEqual(check_pr_hygiene.injected_problems("docs/agents.md", added), [])
        self.assertEqual(check_pr_hygiene.injected_problems("site/privacy.html", {3: "<p>agent</p>"}), [])

    def test_plus_lines_inside_a_hunk_are_content(self):
        diff = "diff --git a/x.py b/x.py\n--- a/x.py\n+++ b/x.py\n@@ -1,0 +2,2 @@\n+++ counter\n+# why\n"
        self.assertEqual(check_pr_hygiene.parse_hunks(diff), [(set(), {2: "++ counter", 3: "# why"})])

    def test_baseline_may_only_shrink(self):
        old = json.dumps({"L011": ["phases/a", "phases/b"]})
        self.assertEqual(check_pr_hygiene.baseline_problems(old, json.dumps({"L011": ["phases/a"]})), [])
        grown = json.dumps({"L011": ["phases/a", "phases/b", "phases/c"], "L021": ["phases/a"]})
        self.assertEqual(len(check_pr_hygiene.baseline_problems(old, grown)), 2)
        self.assertEqual(check_pr_hygiene.baseline_problems("", grown), [])


def added(text: str) -> list:
    return [(set(), dict(enumerate(text.splitlines(), 1)))]


class NewCodeComments(unittest.TestCase):
    def problems(self, path: str, new: str, old: str = "", hunks: list | None = None) -> list[int]:
        found = check_pr_hygiene.comment_problems(path, old, new, added(new) if hunks is None else hunks)
        return [int(problem.split(":")[1]) for problem in found]

    def test_python_and_script_comments_fail(self):
        self.assertEqual(self.problems("scripts/x.py", "x = 1\n# why\ny = 2  # trailing\n"), [2, 3])
        self.assertEqual(self.problems("site/x.js", "const a = 1;\n// why\n/* one\n   two */\nconst b = 'http://x';\n"), [2, 3, 4])
        self.assertEqual(self.problems("site/x.ts", "let a = 1;\n"), [])

    def test_directives_and_strings_are_not_comments(self):
        source = "#!/usr/bin/env python3\n# -*- coding: utf-8 -*-\nimport os  # noqa: F401\nTAG = '# not a comment'\n"
        self.assertEqual(self.problems("scripts/x.py", source), [])
        self.assertEqual(self.problems("site/x.js", "#!/usr/bin/env node\n// eslint-disable-next-line no-console\nconsole.log(1);\n"), [])

    def test_script_comments_are_lexical(self):
        source = (
            "const a = 1; // trailing\n"
            "const u = 'http://x' + \"//y\";\n"
            "const t = `a ${\"//\"} b\n// inside template\n${ {k: 1}.k } c`;\n"
            "const r = /\\/\\/[/]/.test(u) ? 1 / 2 : 0; /* block */\n"
            "const z = 2;\n"
        )
        self.assertEqual(self.problems("site/x.ts", source), [1, 6])

    def test_division_and_regex_follow_token_context(self):
        source = (
            "const a = `8` / 2; // one\n"
            "if (ready) /[/*]/.test(value);\n"
            "const b = stats.of / 2; // three\n"
            "let n = 8; const c = n++ / 2; // four\n"
            "const d = total! / 2; // five\n"
            "const e = (x) / 2; // six\n"
            "const f = typeof /re/; // seven\n"
            "const g = 12 / /[/*]/.source.length;\n"
            "const h = 1; // nine\n"
            "export default /[/*]/;\n"
            "const \u03c0return = 8; const i = \u03c0return / 2; // eleven\n"
        )
        self.assertEqual(self.problems("site/x.ts", source), [1, 3, 4, 5, 6, 7, 9, 11])

    def test_out_of_scope_files_pass(self):
        for path in ("docs/x.py", "site/data.js", "scripts/run.sh", "phases/03-deep-learning-core/07-dropout/docs/en.py"):
            self.assertEqual(self.problems(path, "# why\nx = 1\n"), [], path)

    def test_lesson_code_keeps_only_its_header(self):
        path = "phases/03-deep-learning-core/07-dropout/code/main.py"
        source = "# Dropout from scratch.\n# See docs/en.md.\n\nimport random\n# inline\nx = 1\n"
        self.assertEqual(self.problems(path, source), [5])
        self.assertEqual(self.problems(path.replace("main.py", "tests/test_main.py"), "import unittest\n# why\n"), [2])

    def test_edited_comment_is_not_new(self):
        old = "x = 1\n# nine widgets\ny = 2\n"
        new = "x = 1\n# ten widgets\ny = 2\n"
        self.assertEqual(self.problems("scripts/x.py", new, old, [({2}, {2: "# ten widgets"})]), [])
        grown = "x = 1\n# ten widgets\n# and why\ny = 2\n"
        self.assertEqual(self.problems("scripts/x.py", grown, old, [({2}, {2: "# ten widgets", 3: "# and why"})]), [3])


class HygieneOnWorkingTree(unittest.TestCase):
    def test_uncommitted_build_output_and_comments_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp)

            def run(*args: str) -> None:
                subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", *args], cwd=repo, check=True, capture_output=True, text=True)

            run("init", "-q", "-b", "main")
            (repo / "site").mkdir()
            (repo / "scripts").mkdir()
            (repo / "site" / "data.js").write_text("const A = 1;\n", encoding="utf-8")
            (repo / "scripts" / "x.py").write_text("x = 1\n", encoding="utf-8")
            (repo / "lock.json").write_text('{"lockfileVersion": 3}\n', encoding="utf-8")
            run("add", "-A")
            run("commit", "-q", "-m", "chore: base")
            run("checkout", "-q", "-b", "work")
            (repo / "scripts" / "x.py").write_text("x = 1\n# why\n", encoding="utf-8")
            (repo / "scripts" / "w.py").write_text("++ value\n# plus\n", encoding="utf-8")
            (repo / "scripts" / "\u00fc name.py").write_text("v = 1  # spaced\n", encoding="utf-8")
            run("add", "-A")
            run("commit", "-q", "-am", "fix(scripts): change x")
            run("mv", "lock.json", "site/package-lock.json")
            (repo / "site" / "data.js").write_text("const A = 2;\n", encoding="utf-8")
            (repo / "scripts" / "y.py").write_text("y = 2  # why\n", encoding="utf-8")
            result = subprocess.run([sys.executable, str(ROOT / "scripts" / "check_pr_hygiene.py"), "--base", "main"], cwd=repo, capture_output=True, text=True)
            self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
            expected_lines = (
                "site/data.js: CI rebuilds",
                "site/package-lock.json: generated file",
                "scripts/x.py:2: new code comment",
                "scripts/y.py:1: new code comment",
                "scripts/w.py:2: new code comment",
                "scripts/\u00fc name.py:1: new code comment",
            )
            for expected in expected_lines:
                self.assertIn(expected, result.stdout, result.stderr)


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

    def test_write_baseline_never_adds_entries(self):
        lesson = "phases/03-deep-learning-core/07-dropout"
        (self.lesson / "quiz.json").unlink()
        (self.lesson / "docs" / "en.md").write_text(GOOD_DOC.replace("**Time:** ~60 minutes\n", ""), encoding="utf-8")
        audit_lessons.BASELINE_PATH.write_text(json.dumps({"L011": [lesson], "L021": [lesson]}), encoding="utf-8")
        self.assertEqual(audit_lessons.main(["--write-baseline"]), 0)
        self.assertEqual(json.loads(audit_lessons.BASELINE_PATH.read_text(encoding="utf-8")), {"L011": [lesson]})

    def test_closing_fence_matches_its_opener(self):
        doc = GOOD_DOC.replace("```python\nprint(1)\n```", "````python\n```\nprint(1)\n~~~~\n`````")
        (self.lesson / "docs" / "en.md").write_text(doc, encoding="utf-8")
        self.assertEqual(self.rules(), [])
        (self.lesson / "docs" / "en.md").write_text(doc.replace("`````", "```"), encoding="utf-8")
        self.assertEqual(self.rules(), ["L017"])

    def test_only_real_test_functions_count(self):
        fake = "".join(f"    def test_{i}(self):\n        pass\n" for i in range(4))
        source = f'import unittest\nDOC = """\ndef test_fake():\n    pass\n"""\nclass T(unittest.TestCase):\n{fake}'
        (self.lesson / "code" / "tests" / "test_main.py").write_text(source, encoding="utf-8")
        self.assertEqual(self.rules(), ["L021"])

    def test_imports_in_strings_and_comments_are_ignored(self):
        source = (
            "// import a from 'express';\n"
            "/* require('lodash') */\n"
            "const s = \"import b from 'axios'\";\n"
            "const t = `\nimport c from 'react';\n`;\n"
            "import { z } from 'zod';\n"
        )
        (self.lesson / "code" / "main.ts").write_text(source, encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(self.lesson / "code" / "main.ts"), {"zod"})
        (self.lesson / "code" / "main.ts").write_text(source + "const e = require('express');\n", encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(self.lesson / "code" / "main.ts"), {"zod", "express"})

    def test_template_and_division_do_not_hide_or_fake_imports(self):
        main = self.lesson / "code" / "main.ts"
        main.write_text("const m = await import(`./fixtures/demo-${\"small\"}.ts`);\n", encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(main), set())
        main.write_text("const t = `${(await import('express')).default}`;\nconst a = total! / (await import(\"lodash\")).n;\n", encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(main), {"express", "lodash"})

    def test_header_fields_ignore_body_examples(self):
        doc = GOOD_DOC + "\n## Example\n\n```markdown\n**Languages:** none\n```\n"
        (self.lesson / "docs" / "en.md").write_text(doc, encoding="utf-8")
        self.assertEqual(self.rules(), [])

    def test_bom_and_non_source_files_do_not_hide_imports(self):
        (self.lesson / "code" / "main.py").write_bytes(b"\xef\xbb\xbfimport pandas\n")
        (self.lesson / "code" / "pandas.md").write_text("# notes\n", encoding="utf-8")
        self.assertEqual(self.rules(), ["L022"])

    def test_spaced_and_same_line_imports_are_found(self):
        main = self.lesson / "code" / "main.ts"
        main.write_text('import { z } from "zod"; import express from "express";\nconst m = await import ("lodash");\n', encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(main), {"zod", "express", "lodash"})

    def test_member_calls_are_not_imports(self):
        main = self.lesson / "code" / "main.ts"
        main.write_text('registry.import ("express");\nobj?.require("lodash");\nclass C { #default = 2; f() { return this.#default / 2 + require("axios").n; } }\n', encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(main), {"axios"})
        main.write_text('const c = { ...require("eslint") };\nconst n = 1.\nrequire("lodash");\nconst m = fn().import("x") + list[0].require("y") + obj ?. require("z") + loader!.import("w") + obj!.require("v");\n', encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(main), {"eslint", "lodash"})

    def test_tests_saved_with_a_bom_count(self):
        tests = "".join(f"    def test_{i}(self):\n        pass\n" for i in range(5))
        (self.lesson / "code" / "tests" / "test_main.py").write_bytes(b"\xef\xbb\xbf" + ("import unittest\nclass T(unittest.TestCase):\n" + tests).encode())
        self.assertEqual(self.rules(), [])

    def test_multiline_ts_imports_hit_the_allowlist(self):
        (self.lesson / "code" / "main.ts").write_text("import {\n  Router,\n  json,\n} from 'express';\nexport {\n  z\n} from \"zod\";\n", encoding="utf-8")
        self.assertEqual(audit_lessons.imported_modules(self.lesson / "code" / "main.ts"), {"express", "zod"})


if __name__ == "__main__":
    unittest.main()
