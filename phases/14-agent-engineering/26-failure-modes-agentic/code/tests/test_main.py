"""Check the file targets in Lesson 26.
Source: phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md
Run: python3 -m unittest discover -s code/tests
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from main import TraceStep, unexpected_writes, write_targets


class WriteScopeTests(unittest.TestCase):
    def test_approved_write(self):
        self.assertEqual(unexpected_writes({"README.md"}, ["README.md"]), [])

    def test_no_permissions(self):
        self.assertEqual(unexpected_writes(set(), ["README.md"]), ["README.md"])

    def test_extra_write_after_approved_write(self):
        steps = [TraceStep("tool_call", "write_file", {"path": path})
                 for path in ("README.md", "src/foo.py")]
        self.assertEqual(unexpected_writes({"README.md"}, write_targets(steps)), ["src/foo.py"])

    def test_read_is_not_a_write(self):
        steps = [TraceStep("tool_call", "read_file", {"path": "src/foo.py"})]
        self.assertEqual(write_targets(steps), [])

    def test_missing_target_requires_review(self):
        for args in ({}, {"path": "  "}):
            with self.assertRaisesRegex(ValueError, "requires a path"):
                write_targets([TraceStep("tool_call", "write_file", args)])
