// Test the memory policy comparison in Lesson 30.
// Source: phases/14-agent-engineering/30-eval-driven-agent-development/docs/en.md
// Run from the lesson with npx tsx --test code/tests/main.test.ts.
// The results below come from the offline mail simulator.

import assert from "node:assert/strict";
import test from "node:test";
import { checkReceipt, ciGate, REQUIRED, runSuite } from "../main";

const baseline = runSuite("none");
const candidate = runSuite("all");
const fixed = runSuite("ticket");

test("pairing by ID finds a regression at identical rates", () => {
  const [ok, report] = ciGate(baseline, [...candidate].reverse(), REQUIRED);
  assert.equal(ok, false);
  assert.match(report, /baseline=75% candidate=75% cases=4 drop=0.00% improved=subject regressed=draft-B/);
});

test("subject revision stops after success or three rounds", () => {
  assert.equal(baseline[3].rounds, 3);
  assert.equal(baseline[3].passed, false);
  assert.equal(candidate[3].rounds, 2);
  assert.equal(candidate[3].final, "[T42] Delivery update");
});

test("a send gets one attempt", () => {
  assert.equal(candidate[1].rounds, 1);
  assert.equal(candidate[1].final, "sent:B");
});

test("a missing or wrong receipt cannot pass", () => {
  for (const receipt of [null, "saved:A", "sent:B"]) {
    assert.equal(checkReceipt("draft-B", "saved:B", receipt).passed, false);
  }
});

test("a required failure still blocks if it was already in the baseline", () => {
  assert.equal(ciGate(candidate, candidate, REQUIRED)[0], false);
});

test("the ticket policy preserves both drafts", () => {
  assert.equal(ciGate(baseline, fixed, REQUIRED)[0], true);
  assert.deepEqual(fixed.slice(0, 3).map((r) => r.final), ["sent:A", "saved:B", "saved:C"]);
});

test("empty, duplicate or missing results cannot pass", () => {
  for (const rows of [[], fixed.slice(1), [...fixed, fixed[0]]]) {
    assert.equal(ciGate(baseline, rows, REQUIRED)[0], false);
  }
  assert.equal(ciGate(fixed.slice(1), fixed.slice(1), REQUIRED)[0], false);
});

test("the threshold permits exactly five percentage points", () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ ...fixed[0], cid: String(i) }));
  const after = rows.map((row, i) => ({ ...row, passed: i !== 0 }));
  assert.equal(ciGate(rows, after, new Set())[0], true);
  assert.equal(ciGate(rows.slice(0, -1), after.slice(0, -1), new Set())[0], false);
});
