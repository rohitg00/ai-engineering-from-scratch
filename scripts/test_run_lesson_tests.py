import contextlib
import io
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest import mock


sys.path.insert(0, str(Path(__file__).resolve().parent))

import run_lesson_tests as runner


PASSING = """
import unittest


class Ok(unittest.TestCase):
    def test_ok(self):
        self.assertTrue(True)
"""

FAILING = """
import unittest


class Broken(unittest.TestCase):
    def test_prints_then_fails(self):
        for index in range(200):
            print(f"noise line {index}")
        self.assertEqual(1, 2, "the doubled value is wrong")

    def test_raises(self):
        raise RuntimeError("the server did not start")

    def test_passes(self):
        self.assertTrue(True)
"""

SLOW = """
import time
import unittest


class Slow(unittest.TestCase):
    def test_hangs(self):
        print("started the slow test", flush=True)
        time.sleep(30)
"""


class RunLessonTestsTests(unittest.TestCase):
    def run_runner(self, lessons, *argv):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name, source in lessons.items():
                tests = root / "phases" / "01-fixtures" / name / "code" / "tests"
                tests.mkdir(parents=True)
                (tests / "test_lesson.py").write_text(textwrap.dedent(source), encoding="utf-8")
            out = io.StringIO()
            with mock.patch.object(runner, "ROOT", root), mock.patch.object(runner, "PHASES", root / "phases"), \
                    mock.patch.object(sys, "argv", ["run_lesson_tests.py", *argv]), contextlib.redirect_stdout(out):
                code = runner.main()
        return code, out.getvalue()

    def test_pass_output_stays_one_line(self):
        code, out = self.run_runner({"01-ok": PASSING})
        self.assertEqual(code, 0)
        self.assertEqual(out, "PASS phases/01-fixtures/01-ok (discover code/tests)\n\n1 passed, 0 skipped, 0 failed\n")

    def test_failure_prints_test_names_and_traceback(self):
        code, out = self.run_runner({"01-ok": PASSING, "02-broken": FAILING})
        self.assertEqual(code, 1)
        lines = out.splitlines()
        self.assertIn("PASS phases/01-fixtures/01-ok (discover code/tests)", lines)
        self.assertIn("FAIL phases/01-fixtures/02-broken (discover code/tests): FAILED (failures=1, errors=1)", lines)
        live, summary = out.split("\nFailures:\n")
        for section, indent in ((live, "    "), (summary, "      ")):
            self.assertIn(f"{indent}failed test: test_prints_then_fails (test_lesson.Broken.test_prints_then_fails)", section)
            self.assertIn(f"{indent}failed test: test_raises (test_lesson.Broken.test_raises)", section)
            self.assertIn(f"{indent}AssertionError: 1 != 2 : the doubled value is wrong", section)
            self.assertIn(f"{indent}RuntimeError: the server did not start", section)
            self.assertIn(f"{indent}last {runner.TAIL_LINES} of ", section)
            self.assertNotIn("noise line 0\n", section)
        self.assertTrue(summary.startswith("  phases/01-fixtures/02-broken (discover code/tests): FAILED (failures=1, errors=1)\n"))
        self.assertIn("\n1 passed, 0 skipped, 1 failed\n", out)

    def test_failure_detail_is_bounded(self):
        detail = runner.failure_detail("\n".join(f"out {index}" for index in range(500)), "FAIL: test_x (m.C.test_x)\nTraceback\nAssertionError")
        self.assertEqual(detail[0], "failed test: test_x (m.C.test_x)")
        self.assertEqual(detail[1], f"last {runner.TAIL_LINES} of 503 output lines:")
        self.assertEqual(len(detail), runner.TAIL_LINES + 2)
        self.assertEqual(detail[-1], "AssertionError")

    def test_timeout_prints_partial_output(self):
        code, out = self.run_runner({"01-slow": SLOW}, "--timeout", "3")
        self.assertEqual(code, 1)
        self.assertIn("FAIL phases/01-fixtures/01-slow (discover code/tests): timed out after 3s\n    started the slow test\n", out)
        self.assertIn("\n  phases/01-fixtures/01-slow (discover code/tests): timed out after 3s\n      started the slow test\n", out)


if __name__ == "__main__":
    unittest.main()
