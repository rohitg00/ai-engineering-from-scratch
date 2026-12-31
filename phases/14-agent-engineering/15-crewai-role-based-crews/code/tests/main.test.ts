// Tests for role-based agent teams (phase 14 / lesson 15)
// Source: phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md
// Run from the lesson with npx tsx --test code/tests/main.test.ts
// All tasks and tools use local fixtures.

import assert from "node:assert/strict";
import test from "node:test";
import {
  Agent, Task, Flow, HierarchicalCrew, Memory, SequentialCrew, buildAgents, search, tool,
} from "../main";

test("research uses the first marked search tool and passes the topic", () => {
  const [researcher] = buildAgents();
  const local = tool("Local SEARCH")(q => `match: ${q}`);
  const tools = [() => "unmarked", tool("Other")(() => "ignored"), local, search];
  assert.equal(researcher.fn("reports", tools), "3 sources on reports: match: reports");
  assert.equal(researcher.fn("reports", []), "3 sources on reports: src1, src2, src3");
  assert.match(search("CrewAI"), /flows guide/);
});

test("context selects earlier tasks by identity and preserves the requested order", () => {
  const agent = new Agent("echo", "", "", input => `<${input}>`);
  const first = new Task("draft", "", agent);
  const second = new Task("draft", "", agent);
  const third = new Task("review", "", agent, [second, first]);
  const crew = new SequentialCrew([agent], [first, second, third]);
  assert.deepEqual(crew.kickoff({ topic: "a" }), [
    "[echo] <a>", "[echo] <<a>>", "[echo] <<<a>>\n\n<a>>",
  ]);
  assert.equal(crew.kickoff({ topic: "b" })[0], "[echo] <b>");
});

test("unavailable context falls back to the previous output", () => {
  const echo = new Agent("echo", "", "", input => input + "!");
  const first = new Task("draft", "", echo);
  const future = new Task("publish", "", echo);
  const next = new Task("edit", "", echo, [future]);
  assert.deepEqual(new SequentialCrew([echo], [first, next]).kickoff({}), ["[echo] !", "[echo] !!"]);
});

test("manager sees completed roles and stops before another assignment", () => {
  const memory = new Memory();
  const agents = buildAgents();
  const manager = new Agent<Set<string>>("manager", "", "", done =>
    agents.find(agent => !done.has(agent.role))?.role ?? "done",
  );
  const specialists = new Map(agents.map(a => [a.role, a]));
  const crew = new HierarchicalCrew(manager, specialists, 5, memory);
  const result = crew.kickoff("agent engineering");
  assert.equal(result.length, 4);
  assert.match(result[2], /^\[manager -> editor\] final brief .*draft .*3 sources on agent/);
  assert.equal(result[3], "[manager] done");
  assert.deepEqual(memory.shortTerm.map(([role]) => role), ["researcher", "writer", "editor"]);
  assert.equal(memory.longTerm.length, 0);
});

test("unknown picks stop and repeated picks respect the step budget", () => {
  const manager = new Agent<Set<string>>("manager", "", "", () => "writer");
  const specialists = new Map<string, Agent>();
  const crew = new HierarchicalCrew(manager, specialists, 2);
  assert.deepEqual(crew.kickoff("news"), ["[manager] unknown pick 'writer'"]);
  specialists.set("writer", buildAgents()[1]);
  assert.equal(crew.kickoff("news").length, 2);
});

test("flow records emitted events only and resets its trace on each kickoff", () => {
  const flow = new Flow<number>();
  assert.deepEqual(flow.kickoff(2), []);
  flow.start(n => ["add", n]);
  flow.listen("add")(function increment(n) { return ["end", n + 1]; });
  flow.listen("end")(() => null);
  assert.deepEqual(flow.kickoff(2), [["start", "add", 2], ["increment", "end", 3]]);
  assert.deepEqual(flow.kickoff(5), [["start", "add", 5], ["increment", "end", 6]]);
});

test("a failing start cannot see or leave events from the previous kickoff", () => {
  const flow = new Flow();
  flow.start(value => ["ready", value]);
  const first = flow.kickoff("first");
  let seen = -1;
  flow.start(() => {
    seen = flow.trace.length;
    throw new Error("start failed");
  });
  assert.throws(() => flow.kickoff("second"), /start failed/);
  assert.equal(seen, 0);
  assert.deepEqual(flow.trace, []);
  assert.deepEqual(first, [["start", "ready", "first"]]);
});

test("an identical query ranks first, with stable ties and unit vectors", () => {
  const memory = new Memory(7);
  assert.deepEqual(memory.recallLongTerm("brief"), []);
  memory.writeLongTerm("writer", "draft");
  memory.writeLongTerm("editor", "brief");
  memory.writeLongTerm("reviewer", "brief");
  const hits = memory.recallLongTerm("brief");
  assert.deepEqual(hits.map(([role]) => role), ["editor", "reviewer"]);
  assert.ok(Math.abs(hits[0][2] - 1) < 1e-12);
  assert.equal(memory.longTerm[0][2].length, 7);
  assert.deepEqual(memory.recallLongTerm("brief", 1), hits.slice(0, 1));
});

test("a second run retains entity and long-term memory after a short-term reset", () => {
  const memory = new Memory();
  const agents = buildAgents();
  const tasks = agents.map(a => new Task(a.role, "", a));
  const crew = new SequentialCrew(agents, tasks, memory);
  memory.writeEntity("project", "status", "draft");
  const first = crew.kickoff({ topic: "agent engineering" });
  memory.resetShortTerm();
  assert.equal(memory.shortTerm.length, 0);
  assert.deepEqual(crew.kickoff({ topic: "agent engineering" }), first);
  assert.equal(memory.shortTerm.length, 3);
  assert.equal(memory.longTerm.length, 6);
  assert.equal(memory.entity.get("project")?.get("status"), "draft");
});
