// Lesson: Role-Based Agent Teams (phase 14 / lesson 15)
// TypeScript port of code/main.py. Node standard library only.
// Source: phases/14-agent-engineering/15-crewai-role-based-crews/docs/en.md
// Run: npx tsx phases/14-agent-engineering/15-crewai-role-based-crews/code/main.ts

import { createHash } from "node:crypto";

type Tool = ((query: string) => string) & { toolName?: string; isTool?: boolean };

export function tool(name: string) {
  return (fn: (query: string) => string): Tool =>
    Object.assign(fn, { toolName: name, isTool: true });
}

export const search = tool("Search the web")((query) => {
  const topic = query.toLowerCase();
  if (topic.includes("agent engineering")) return "src1: agent loop, src2: tool use, src3: memory";
  if (topic.includes("crewai")) return "src1: docs intro, src2: flows guide, src3: tools ref";
  return "src1: generic, src2: generic, src3: generic";
});

export class Agent<Input = string> {
  constructor(
    readonly role: string,
    readonly goal: string,
    readonly backstory: string,
    readonly fn: (prior: Input, tools: Tool[], memory?: Memory) => string,
    readonly tools: Tool[] = [],
  ) {}
}

export class Task {
  constructor(
    readonly description: string,
    readonly expectedOutput: string,
    readonly agent: Agent,
    readonly context: Task[] = [],
  ) {}
}

export class SequentialCrew {
  constructor(readonly agents: Agent[], readonly tasks: Task[], readonly memory?: Memory) {}

  kickoff(inputs: { topic?: string }): string[] {
    const outputs: string[] = [];
    const byTask = new Map<Task, string>();
    let prior = inputs.topic ?? "";
    for (const task of this.tasks) {
      const { agent, context } = task;
      const joined = context.filter(t => byTask.has(t)).map(t => byTask.get(t)).join("\n\n");
      const out = agent.fn(joined || prior, agent.tools, this.memory);
      outputs.push(`[${agent.role}] ${out}`);
      byTask.set(task, out);
      prior = out;
      this.memory?.writeShortTerm(agent.role, out);
      this.memory?.writeLongTerm(agent.role, out);
    }
    return outputs;
  }
}

export class HierarchicalCrew {
  constructor(
    readonly manager: Agent<Set<string>>,
    readonly specialists: Map<string, Agent>,
    readonly maxSteps = 5,
    readonly memory?: Memory,
  ) {}

  kickoff(topic: string): string[] {
    const outputs: string[] = [];
    const done = new Set<string>();
    let current = topic;
    for (let step = 0; step < this.maxSteps; step++) {
      const pick = this.manager.fn(done, []);
      if (pick === "done") {
        outputs.push("[manager] done");
        break;
      }
      const agent = this.specialists.get(pick);
      if (!agent) {
        outputs.push(`[manager] unknown pick '${pick}'`);
        break;
      }
      current = agent.fn(current, agent.tools, this.memory);
      outputs.push(`[manager -> ${agent.role}] ${current}`);
      done.add(pick);
      this.memory?.writeShortTerm(agent.role, current);
    }
    return outputs;
  }
}

type Event<T> = [topic: string, value: T];
type Listener<T> = (value: T) => Event<T> | null;
type Trace<T> = [step: string, topic: string, value: T][];

export class Flow<T = string> {
  private startStep?: (payload: T) => Event<T>;
  private listeners = new Map<string, Listener<T>>();
  trace: Trace<T> = [];

  start(fn: (payload: T) => Event<T>) {
    this.startStep = fn;
    return fn;
  }

  listen(topic: string) {
    return (fn: Listener<T>) => {
      this.listeners.set(topic, fn);
      return fn;
    };
  }

  kickoff(payload: T): Trace<T> {
    if (!this.startStep) return [];
    this.trace = [];
    let [topic, value] = this.startStep(payload);
    this.trace.push(["start", topic, value]);
    while (true) {
      const step = this.listeners.get(topic);
      if (!step) break;
      const next = step(value);
      if (next === null) break;
      [topic, value] = next;
      this.trace.push([step.name, topic, value]);
    }
    return this.trace;
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Memory {
  shortTerm: [role: string, value: string][] = [];
  longTerm: [role: string, value: string, vector: number[]][] = [];
  entity = new Map<string, Map<string, string>>();

  constructor(readonly dim = 16) {}

  private embed(text: string): number[] {
    const seed = createHash("sha256").update(text).digest().readUInt32LE();
    const random = mulberry32(seed);
    const v: number[] = [];
    while (v.length < this.dim) {
      const radius = Math.sqrt(-2 * Math.log(1 - random()));
      const angle = 2 * Math.PI * random();
      v.push(radius * Math.cos(angle));
      if (v.length < this.dim) v.push(radius * Math.sin(angle));
    }
    const norm = Math.sqrt(v.reduce((sum, x) => sum + x * x, 0));
    return norm > 0 ? v.map(x => x / norm) : v;
  }

  writeShortTerm(role: string, value: string) {
    this.shortTerm.push([role, value]);
  }

  writeLongTerm(role: string, value: string) {
    this.longTerm.push([role, value, this.embed(value)]);
  }

  writeEntity(id: string, key: string, value: string) {
    const fields = this.entity.get(id) ?? new Map<string, string>();
    fields.set(key, value);
    this.entity.set(id, fields);
  }

  recallLongTerm(query: string, k = 2): [string, string, number][] {
    if (!this.longTerm.length) return [];
    const q = this.embed(query);
    const scored = this.longTerm.map(([role, value, vector]): [string, string, number] => {
      const score = vector.reduce((sum, x, i) => sum + x * q[i], 0);
      return [role, value, score];
    });
    return scored.sort((a, b) => b[2] - a[2]).slice(0, k);
  }

  resetShortTerm() {
    this.shortTerm = [];
  }
}

function researcher(topic: string, tools: Tool[]): string {
  const lookup = tools.find(t => t.isTool && t.toolName?.toLowerCase().includes("search"));
  const sources = lookup ? lookup(topic) : "src1, src2, src3";
  return `3 sources on ${topic}: ${sources}`;
}

function writer(prior: string): string {
  return `draft (3 paragraphs) from sources: ${Array.from(prior).slice(0, 60).join("")}`;
}

function editor(prior: string): string {
  return `final brief (tightened, 800 words): ${Array.from(prior).slice(0, 60).join("")}`;
}

function manager(done: Set<string>): string {
  return ["researcher", "writer", "editor"].find(role => !done.has(role)) ?? "done";
}

export function buildAgents(): [Agent, Agent, Agent] {
  return [
    new Agent("researcher", "find 3 credible sources", "former librarian. terse. cites primaries.", researcher, [search]),
    new Agent("writer", "turn sources into a draft", "editorial voice. paragraphs of three.", writer),
    new Agent("editor", "tighten draft to final brief", "cuts adjectives. enforces house style.", editor),
  ];
}

function main() {
  console.log("=".repeat(70));
  console.log("CREWAI CREW AND FLOW - Phase 14, Lesson 15");
  console.log("=".repeat(70));

  const agents = buildAgents();
  const [research, draft, edit] = agents;
  const memory = new Memory();
  const topic = "agent engineering 2026";

  console.log("\n1. SequentialCrew (researcher -> writer -> editor)");
  const seq = new SequentialCrew(agents, [
    new Task("research the topic", "3 sources", research),
    new Task("write a draft", "3 paragraphs", draft),
    new Task("edit to final brief", "800 words", edit),
  ], memory);
  for (const line of seq.kickoff({ topic })) console.log(`  ${line}`);

  console.log("\n2. HierarchicalCrew (manager routes)");
  const lead = new Agent("manager", "pick next specialist", "PM background. routes by missing role.", manager);
  const specialists = new Map(agents.map(agent => [agent.role, agent]));
  const hierarchy = new HierarchicalCrew(lead, specialists, 5, memory);
  for (const line of hierarchy.kickoff(topic)) console.log(`  ${line}`);

  console.log("\n3. Flow (deterministic, event-driven)");
  const flow = new Flow();
  function run(agent: Agent, input: string): string {
    const output = agent.fn(input, agent.tools, memory);
    memory.writeShortTerm(agent.role, output);
    memory.writeLongTerm(agent.role, output);
    return output;
  }

  flow.start(input => ["researched", run(research, input)]);
  flow.listen("researched")(function on_researched(prior) {
    return ["drafted", run(draft, prior)];
  });
  flow.listen("drafted")(function on_drafted(prior) {
    return ["edited", run(edit, prior)];
  });
  flow.listen("edited")(function on_edited() {
    return null;
  });
  for (const [step, event, output] of flow.kickoff(topic)) {
    console.log(`  [${step}] topic='${event}' out=${output.slice(0, 60)}`);
  }

  console.log("\n4. Memory: recall_long_term('brief')");
  for (const [role, value, score] of memory.recallLongTerm("brief")) {
    const signed = (score >= 0 ? "+" : "") + score.toFixed(3);
    console.log(`  [${role}] score=${signed} value=${value.slice(0, 50)}`);
  }

  console.log("\n5. Second kickoff (long-term memory survives)");
  memory.resetShortTerm();
  const seq2 = new SequentialCrew(agents, [
    new Task("research", "3 sources", research),
    new Task("draft", "3 paragraphs", draft),
    new Task("edit", "800 words", edit),
  ], memory);
  seq2.kickoff({ topic });
  console.log(`  long_term entries: ${memory.longTerm.length}`);
  console.log(`  short_term entries (this run): ${memory.shortTerm.length}`);

  console.log();
  console.log("Crew: LLM picks the shape. Flow: code owns the shape.");
  console.log("Docs (2026): start production with a Flow; fold Crews in as sub-steps.");
}

if (require.main === module) main();
