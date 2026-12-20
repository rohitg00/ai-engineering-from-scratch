import assert from "node:assert/strict";
import test from "node:test";
import { Plan, PlanStep, ScriptedSolver, ToolRegistry, fakeSearch, roundedMillion, runWorkers } from "../main";

function fixture() {
  const plan = new Plan([
    new PlanStep("E1", "search", { query: "capital of France" }),
    new PlanStep("E2", "lookup", { query: "population of #E1" }),
    new PlanStep("E3", "round", { text: "#E2" }),
    new PlanStep("E4", "search", { query: "capital of Germany" }),
  ]);
  const calls: unknown[] = [];
  const tools = new ToolRegistry();
  tools.register("search", fakeSearch);
  tools.register("lookup", fakeSearch);
  tools.register("round", args => {
    calls.push(args.text);
    return roundedMillion(args);
  });
  return { plan, tools, calls };
}

test("successful lookup supplies the population", () => {
  const { plan, tools, calls } = fixture();
  assert.equal(runWorkers(plan, tools).E3, "11 million");
  assert.deepEqual(calls, ["11.2 million metro"]);
});

test("failed lookup never reaches rounding", () => {
  const { plan, tools, calls } = fixture();
  tools.register("lookup", () => "error: 503 unavailable");
  const results = runWorkers(plan, tools);
  assert.deepEqual(results.E2, { status: "error", reason: "503 unavailable" });
  assert.deepEqual(results.E3, { status: "blocked", reason: "E2" });
  assert.deepEqual(calls, []);
  const answer = new ScriptedSolver("{E1} {E3} {E4}").solve("", plan, results);
  assert.equal(answer, "Paris unavailable Berlin");
});

test("an exception blocks an indirect consumer even with one good input", () => {
  const { plan, tools } = fixture();
  tools.register("lookup", () => { throw new Error("lookup"); });
  plan.steps.push(new PlanStep("E5", "search", { query: "#E4 and #E3" }));
  const results = runWorkers(plan, tools);
  assert.deepEqual(results.E2, { status: "error", reason: "Error: lookup" });
  assert.deepEqual(results.E5, { status: "blocked", reason: "E3" });
  assert.equal(results.E4, "Berlin");
});

test("an unexpected number is not a population", () => {
  const { plan, tools, calls } = fixture();
  tools.register("lookup", () => "HTTP 503");
  assert.deepEqual(runWorkers(plan, tools).E3, {
    status: "error", reason: "expected a population in millions",
  });
  assert.deepEqual(calls, ["HTTP 503"]);
});

test("a duplicate ID cannot reuse a stale success", () => {
  const { plan, tools, calls } = fixture();
  plan.steps.push(new PlanStep("E2", "missing", {}));
  assert.throws(() => runWorkers(plan, tools), /duplicate step ID/);
  assert.deepEqual(calls, []);
});

test("nested arguments fail before dispatch", () => {
  const { plan, tools } = fixture();
  let searches = 0;
  tools.register("search", () => {
    searches++;
    return "error: 503 unavailable";
  });
  for (const payload of [{ summary: "#E1" }, ["#E1"]]) {
    plan.steps[1].args = { payload };
    assert.throws(() => runWorkers(plan, tools), /expected scalar arguments for E2/);
  }
  assert.equal(searches, 0);
});

test("an invalid result blocks only its consumers", () => {
  const { plan, tools, calls } = fixture();
  for (const value of [null, 503, { message: "unavailable" }]) {
    tools.register("lookup", () => value);
    const results = runWorkers(plan, tools);
    assert.deepEqual(results.E2, { status: "error", reason: "expected a string result" });
    assert.deepEqual(results.E3, { status: "blocked", reason: "E2" });
    assert.equal(results.E4, "Berlin");
  }
  assert.deepEqual(calls, []);
});
