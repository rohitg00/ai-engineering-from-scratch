// Check the file targets in Lesson 26.
// Source: phases/14-agent-engineering/26-failure-modes-agentic/docs/en.md
// Run from the lesson directory.
// npx tsx --test code/tests/main.test.ts

import assert from "node:assert/strict";
import test from "node:test";
import { TraceStep, unexpectedWrites, writeTargets } from "../main";

test("an approved write passes", () => {
  assert.deepEqual(unexpectedWrites(new Set(["README.md"]), ["README.md"]), []);
});

test("an empty permission set excludes every write", () => {
  assert.deepEqual(unexpectedWrites(new Set(), ["README.md"]), ["README.md"]);
});

test("an approved write does not permit the next target", () => {
  const steps = ["README.md", "src/foo.py"].map((path) => new TraceStep("tool_call", "write_file", { path }));
  assert.deepEqual(unexpectedWrites(new Set(["README.md"]), writeTargets(steps)), ["src/foo.py"]);
});

test("a read is not a write", () => {
  const steps = [new TraceStep("tool_call", "read_file", { path: "src/foo.py" })];
  assert.deepEqual(writeTargets(steps), []);
});

test("a missing target requires review", () => {
  const targets: Record<string, string>[] = [{}, { path: "  " }];
  for (const args of targets) {
    assert.throws(() => writeTargets([new TraceStep("tool_call", "write_file", args)]), /requires a path/);
  }
});
