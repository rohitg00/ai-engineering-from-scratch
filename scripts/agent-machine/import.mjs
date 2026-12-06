import * as C from "../machine-import/core.mjs";

export const REPLAY = 60;
export const SLOTS = 8;
export const OPS = ["chat", "text_completion", "generate_content", "embeddings", "retrieval", "execute_tool", "invoke_agent", "create_agent", "invoke_workflow", "memory", "verify"];
const MODEL = ["chat", "text_completion", "generate_content"];
const CONTAINER = ["invoke_agent", "create_agent", "invoke_workflow"];

function anyValue(value, depth = 0) {
  if (!C.isObject(value) || depth > 8) return undefined;
  if (C.own(value, "stringValue") !== undefined) return String(value.stringValue);
  if (C.own(value, "boolValue") !== undefined) return value.boolValue === true;
  if (C.own(value, "intValue") !== undefined) return C.finite(value.intValue);
  if (C.own(value, "doubleValue") !== undefined) return C.finite(value.doubleValue);
  if (C.own(value, "bytesValue") !== undefined) return String(value.bytesValue);
  const array = C.own(value, "arrayValue");
  if (array !== undefined) return Array.isArray(C.own(array, "values")) ? array.values.map((item) => anyValue(item, depth + 1)) : [];
  const list = C.own(value, "kvlistValue");
  if (list !== undefined) return attributesOf(C.own(list, "values"), depth + 1);
  return undefined;
}

export function attributesOf(list, depth = 0) {
  const out = new Map();
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    const key = C.own(item, "key");
    if (typeof key === "string" && key) out.set(key, anyValue(C.own(item, "value"), depth));
  }
  return out;
}

const text = (value) => (typeof value === "string" ? value : "");

function otlpRequests(parsed) {
  if (parsed.kind === "lines") return parsed.records.map((record) => ({ line: record.line, value: record.value }));
  const doc = parsed.value;
  if (Array.isArray(doc)) return doc.map((value) => ({ line: null, value }));
  return [{ line: null, value: doc }];
}

export function isOtlp(parsed) {
  return otlpRequests(parsed).some((item) => Array.isArray(C.own(item.value, "resourceSpans")));
}

function statusOf(status) {
  const code = C.own(status, "code");
  return code === 2 || code === "2" || code === "STATUS_CODE_ERROR" ? "error" : "ok";
}

export function fromOtlp(parsed) {
  const warnings = [];
  const raw = [];
  let skipped = 0;
  let inexact = 0;
  for (const request of otlpRequests(parsed)) {
    const where = request.line ? `line ${request.line}` : "the file";
    const resources = C.own(request.value, "resourceSpans");
    if (!Array.isArray(resources)) throw C.fail(`${where} has no resourceSpans array, so it is not OTLP trace JSON.`);
    for (const resource of resources) {
      const resAttrs = attributesOf(C.own(C.own(resource, "resource"), "attributes"));
      const service = text(resAttrs.get("service.name"));
      const scopes = C.own(resource, "scopeSpans");
      if (!Array.isArray(scopes)) continue;
      for (const scope of scopes) {
        const spans = C.own(scope, "spans");
        if (!Array.isArray(spans)) continue;
        for (const span of spans) {
          if (raw.length >= C.LIMITS.records) throw C.fail(`More than ${C.LIMITS.records.toLocaleString("en-US")} spans. Export one trace and try again.`);
          const spanId = text(C.own(span, "spanId"));
          const start = C.bigIntOf(C.own(span, "startTimeUnixNano"));
          if (!spanId || !start || start.value === 0n) {
            skipped++;
            continue;
          }
          const end = C.bigIntOf(C.own(span, "endTimeUnixNano"));
          if (!start.exact || (end && !end.exact)) inexact++;
          raw.push({ span, spanId, traceId: text(C.own(span, "traceId")), service, start: start.value, end: end && end.value >= start.value ? end.value : null });
        }
      }
    }
  }
  if (skipped) warnings.push(`${C.plural(skipped, "span")} had no spanId or start time and were left out.`);
  if (!raw.length) throw C.fail("The OTLP JSON holds no spans with a spanId and a start time.");
  if (inexact) warnings.push(`${C.plural(inexact, "timestamp")} were JSON numbers past 2^53, so they lost precision. OTLP JSON writes 64-bit times as strings.`);
  const byTrace = new Map();
  for (const item of raw) {
    if (!byTrace.has(item.traceId)) byTrace.set(item.traceId, []);
    byTrace.get(item.traceId).push(item);
  }
  const traces = [...byTrace.entries()].sort((a, b) => b[1].length - a[1].length || (a[1][0].start < b[1][0].start ? -1 : 1));
  const [traceId, chosen] = traces[0];
  if (traces.length > 1) warnings.push(`The file holds ${traces.length} traces. Replaying trace ${C.clip(traceId, 12) || "(no id)"} with ${C.plural(chosen.length, "span")}; the others are left out.`);
  const epoch = chosen.reduce((min, item) => (item.start < min ? item.start : min), chosen[0].start);
  let open = 0;
  const seen = new Set();
  const spans = [];
  for (const item of chosen) {
    if (seen.has(item.spanId)) throw C.fail(`Span ${C.clip(item.spanId, 24)} appears twice in trace ${C.clip(traceId, 12)}.`);
    seen.add(item.spanId);
    const span = item.span;
    const attrs = attributesOf(C.own(span, "attributes"));
    if (item.end === null) open++;
    const events = Array.isArray(C.own(span, "events")) ? span.events : [];
    const exception = events.map((event) => attributesOf(C.own(event, "attributes"))).find((map) => map.has("exception.message") || map.has("exception.type"));
    const status = statusOf(C.own(span, "status"));
    const op = text(attrs.get("gen_ai.operation.name"));
    const input = C.finite(attrs.get("gen_ai.usage.input_tokens")) || 0;
    const output = C.finite(attrs.get("gen_ai.usage.output_tokens")) || 0;
    spans.push({
      id: item.spanId,
      parent: text(C.own(span, "parentSpanId")) || undefined,
      name: C.clip(text(C.own(span, "name")) || "(unnamed span)"),
      start: C.round(C.msBetween(epoch, item.start), 3),
      end: C.round(C.msBetween(epoch, item.end === null ? item.start : item.end), 3),
      status,
      usage: Math.max(0, input) + Math.max(0, output),
      op: OPS.includes(op) && op !== "memory" && op !== "verify" ? op : "",
      tool: C.clip(text(attrs.get("gen_ai.tool.name")), 48),
      error: status === "error" ? C.clip(text(C.own(C.own(span, "status"), "message")) || text(attrs.get("error.type")) || (exception ? text(exception.get("exception.message")) || text(exception.get("exception.type")) : "")) : "",
      errorType: text(attrs.get("error.type")),
    });
  }
  if (open) warnings.push(`${C.plural(open, "span")} had no end time and count as 0 ms.`);
  const service = chosen.find((item) => item.service);
  return { format: "OTLP JSON", spans, warnings, strict: false, traces: traces.length, service: service ? C.clip(service.service, 48) : "" };
}

export function fromSpanLines(parsed) {
  const records = parsed.kind === "lines" ? parsed.records : [{ line: 1, value: parsed.value }];
  const spans = records.map(({ line, value }) => {
    const bad = (why) => C.fail(`Line ${line}: ${why}`);
    if (!C.isObject(value)) throw bad("a span must be a JSON object.");
    const id = C.own(value, "id");
    const name = C.own(value, "name");
    const parent = C.own(value, "parent");
    const status = C.own(value, "status");
    const op = C.own(value, "op");
    if (typeof id !== "string" || !id) throw bad('"id" must be a non-empty string.');
    if (typeof name !== "string") throw bad('"name" must be a string.');
    if (parent !== undefined && typeof parent !== "string") throw bad('"parent" must be a string when present.');
    for (const key of ["start", "end", "tokens"]) if (typeof C.own(value, key) !== "number" || !Number.isFinite(value[key])) throw bad(`"${key}" must be a number.`);
    if (value.end < value.start) throw bad('"end" is before "start".');
    if (value.tokens < 0) throw bad('"tokens" is negative.');
    if (status !== "ok" && status !== "error") throw bad('"status" must be "ok" or "error".');
    if (op !== undefined && !OPS.includes(op)) throw bad(`"op" must be one of ${OPS.join(", ")}.`);
    return { id, parent, name: C.clip(name) || "(unnamed span)", start: value.start, end: value.end, status, usage: value.tokens, op: op || "", tool: C.clip(typeof value.tool === "string" ? value.tool : "", 48), error: status === "error" ? C.clip(typeof value.error === "string" ? value.error : "") : "", errorType: "", line };
  });
  const ids = new Map();
  for (const span of spans) {
    if (ids.has(span.id)) throw C.fail(`Line ${span.line}: span id "${C.clip(span.id, 24)}" is already used on line ${ids.get(span.id).line}.`);
    ids.set(span.id, span);
  }
  for (const span of spans) {
    if (span.parent === undefined) continue;
    const parent = ids.get(span.parent);
    if (!parent) throw C.fail(`Line ${span.line}: parent "${C.clip(span.parent, 24)}" is not in the file.`);
    if (span.start < parent.start || span.end > parent.end) throw C.fail(`Line ${span.line}: span "${C.clip(span.id, 24)}" runs outside its parent. Normalize clocks before import.`);
  }
  const epoch = spans.reduce((min, span) => Math.min(min, span.start), Infinity);
  for (const span of spans) {
    span.start = C.round(span.start - epoch, 3);
    span.end = C.round(span.end - epoch, 3);
  }
  return { format: "span JSONL", spans, warnings: [], strict: true, traces: 1, service: "" };
}

function treeOf(spans, warnings, strict) {
  const byId = new Map(spans.map((span) => [span.id, span]));
  const children = new Map();
  let orphans = 0;
  let outside = 0;
  for (const span of spans) {
    if (span.parent !== undefined && !byId.has(span.parent)) {
      orphans++;
      span.parent = undefined;
    }
  }
  for (const span of spans) {
    const seen = new Set([span.id]);
    let at = span.parent;
    while (at !== undefined) {
      if (seen.has(at)) throw C.fail(`Parent links form a loop at span "${C.clip(span.id, 24)}".`);
      seen.add(at);
      at = byId.get(at).parent;
    }
    span.depth = seen.size - 1;
    if (span.parent !== undefined) {
      if (!children.has(span.parent)) children.set(span.parent, []);
      children.get(span.parent).push(span);
      const parent = byId.get(span.parent);
      if (span.start < parent.start || span.end > parent.end) outside++;
    }
  }
  if (orphans && !strict) warnings.push(`${C.plural(orphans, "span")} name a parent that is not in the trace and replay as top-level spans.`);
  if (outside && !strict) warnings.push(`${C.plural(outside, "span")} run outside their parent, a sign of clock skew. Own time clips them to the parent.`);
  return { byId, children };
}

function union(intervals) {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let total = 0;
  let from = -Infinity;
  let to = -Infinity;
  for (const [a, b] of sorted) {
    if (a > to) {
      if (to > from) total += to - from;
      from = a;
      to = b;
    } else to = Math.max(to, b);
  }
  if (to > from) total += to - from;
  return total;
}

function hasUsageBelow(span, children) {
  return (children.get(span.id) || []).some((child) => child.usage > 0 || hasUsageBelow(child, children));
}

export function analyze(input) {
  const { spans, warnings, strict } = input;
  const { children } = treeOf(spans, warnings, strict);
  let skippedUsage = 0;
  for (const span of spans) {
    const kids = children.get(span.id) || [];
    span.own = C.round(Math.max(0, span.end - span.start - union(kids.map((kid) => [Math.max(kid.start, span.start), Math.min(kid.end, span.end)]))), 3);
    const grouping = kids.length > 0 && (CONTAINER.includes(span.op) || !span.op);
    span.container = grouping && !(span.status === "error" && span.parent !== undefined);
    if (strict || !grouping || !hasUsageBelow(span, children)) span.tokens = span.usage;
    else {
      span.tokens = 0;
      if (span.usage) skippedUsage++;
    }
  }
  if (skippedUsage) warnings.push(`${C.plural(skippedUsage, "parent span")} carried token usage that repeats usage on spans below it, so the total counts the lower spans only.`);
  const wallMs = C.round(union(spans.filter((span) => span.parent === undefined).map((span) => [span.start, span.end])), 3);
  const tokens = spans.reduce((sum, span) => sum + span.tokens, 0);
  const errors = spans.filter((span) => span.status === "error");
  const slowest = spans.reduce((best, span) => (!best || span.own > best.own ? span : best), null);
  return { children, wallMs, tokens, errors, slowest };
}

function isRetry(failed, next) {
  return Boolean(failed && next && failed.op === "execute_tool" && next.op === "execute_tool" && failed.status === "error" && failed.parent === next.parent && (failed.tool || failed.name) === (next.tool || next.name) && next.start >= failed.end);
}

export function compile(input) {
  const facts = analyze(input);
  const { spans, warnings } = input;
  const ordered = spans.slice().sort((a, b) => a.start - b.start || a.depth - b.depth);
  const roots = spans.filter((span) => span.parent === undefined);
  const steps = ordered.filter((span) => !span.container);
  if (steps.length > REPLAY) warnings.push(`The trace has ${steps.length.toLocaleString("en-US")} spans to replay. The machine replays the first ${REPLAY} by start time; the totals count every span.`);
  const replay = steps.slice(0, REPLAY);
  const request = roots.length === 1 ? roots[0].name : `${C.plural(roots.length, "top-level span")}`;
  const events = [];
  const context = [];
  const labels = {};
  const evidence = [];
  let clock = 0;
  let turn = 0;
  let calls = 0;
  let attempts = 0;
  let laps = 0;
  let verdict = null;
  let tokens = 0;
  let cards = 0;
  const card = (prefix, label) => {
    const id = `${prefix}-${++cards}`;
    labels[id] = C.clip(label, 40);
    context.push(id);
    while (context.length > SLOTS) {
      const drop = context.findIndex((entry) => !entry.startsWith("req") && !entry.startsWith("doc"));
      context.splice(drop < 0 ? 1 : drop, 1);
    }
    return id;
  };
  const push = (type, station, span, trace, fields = {}) => {
    if (span) {
      clock = Math.max(clock, span.end);
      tokens += span.tokens;
    }
    events.push({ index: events.length, type, station, cost: span ? C.round(span.end - span.start, 1) : fields.cost || 0, clock: C.round(clock, 1), turn, laps, calls, attempts, tokens, context: context.slice(), evidence: evidence.slice(), verdict, trace, span: span ? span.id : null, ...fields });
  };
  const tok = (span) => (span.tokens ? ` · ${span.tokens.toLocaleString("en-US")} tok` : "");
  const err = (span) => (span.status === "error" ? ` · error${span.error ? `: ${span.error}` : ""}` : "");
  const ms = (span) => `${C.round(span.end - span.start, 1).toLocaleString("en-US")} ms`;

  card("req", request);
  push("intake", "intake", null, `trace loaded: ${request}${input.service ? ` · ${input.service}` : ""}`, { card: "req-1" });
  let previous = null;
  replay.forEach((span, i) => {
    const op = span.op;
    if (op === "memory") {
      const id = card("mem", span.name);
      push("memory", "memory", span, `${span.name} · ${ms(span)}${tok(span)}${err(span)}`, { card: id });
    } else if (op === "retrieval" || op === "embeddings") {
      if (span.status === "ok") {
        const id = card("doc", span.name);
        evidence.push(C.clip(span.name, 32));
        push("retrieve", "retrieval", span, `${span.name} · ${ms(span)}${tok(span)}`, { docs: [id] });
      } else push("span", "retrieval", span, `${span.name} · ${ms(span)}${tok(span)}${err(span)}`, { at: "retrieval" });
    } else if (MODEL.includes(op)) {
      turn += 1;
      if (turn > 1) laps += 1;
      push("model", "model", span, `turn ${turn}: ${span.name} · ${ms(span)}${tok(span)}${err(span)}`);
    } else if (op === "execute_tool") {
      const retry = isRetry(previous, span);
      const attempt = retry ? previous.attempt + 1 : 1;
      span.attempt = attempt;
      if (attempt === 1) calls += 1;
      attempts += 1;
      const gap = retry ? C.round(span.start - previous.end, 1) : 0;
      if (retry && gap > 0) push("backoff", "calculator", null, `${gap.toLocaleString("en-US")} ms until attempt ${attempt}`, { cost: gap, attempt: attempt - 1 });
      const label = span.tool || span.name;
      if (span.status === "ok") {
        push("execute", "calculator", span, `attempt ${attempt}: ${label} ran ${ms(span)}`, { attempt, result: { diff: Math.round(span.end - span.start) } });
        card("res", `${label} result`);
        evidence.push(C.clip(label, 32));
        push("observe", "tools", null, `${label} result returned to the context`, { observation: "result" });
      } else {
        const timedOut = /time ?out|deadline/i.test(`${span.errorType} ${span.error}`);
        push(timedOut ? "timeout" : "tool-error", "calculator", span, `attempt ${attempt}: ${label} failed after ${ms(span)}${err(span)}`, { attempt });
        if (!isRetry(span, replay[i + 1])) {
          card("err", `${label} error`);
          push("observe", "tools", null, `${label} error returned to the context`, { observation: "failed" });
        }
      }
    } else if (op === "verify") {
      const ok = span.status === "ok";
      verdict = { ok, code: "verify span", note: span.error || span.name };
      push("verify", "verifier", span, `${span.name}: ${ok ? "passed" : "failed"} · ${ms(span)}${tok(span)}${err(span)}`, { verdict });
      if (!ok) {
        card("fb", `${span.name} feedback`);
        push("observe", "verifier", null, "verifier feedback returned to the context", { observation: "feedback" });
      }
    } else {
      push("span", "controller", span, `${span.name} · ${ms(span)}${tok(span)}${err(span)}${op ? ` · ${op}` : " · no gen_ai operation"}`);
    }
    previous = span;
  });
  const verifies = steps.filter((span) => span.op === "verify");
  if (!replay.some((span) => span.op === "verify")) push("bypass", "verifier", null, verifies.length ? "the verify spans come after the replayed spans: the outcome below still counts them" : "no verify span in this trace: nothing checked the answer");
  const rootFailed = roots.some((span) => span.status === "error");
  const lastVerify = verifies[verifies.length - 1];
  let status = "unchecked";
  if (rootFailed) status = "failed";
  else if (lastVerify) status = lastVerify.status === "ok" ? "verified" : "failed";
  const summary = `${C.plural(spans.length, "span")} over ${C.round(facts.wallMs, 1).toLocaleString("en-US")} ms, ${facts.tokens.toLocaleString("en-US")} tokens, ${C.plural(facts.errors.length, "error span")}.`;
  let verdictText = "No verify span: nothing in the trace checked the answer.";
  if (status === "verified") verdictText = "The last verify span passed.";
  else if (status === "failed") verdictText = rootFailed ? "The top-level span ended in an error." : "The last verify span failed.";
  const outcome = { status, text: `${verdictText} ${summary}`, proposal: status === "failed" ? null : { kind: "answer" }, correct: null };
  push("exit", "exit", null, `exit: ${status}`, { outcome });
  return {
    kind: "agent-trace",
    config: { retrieval: true, tools: true, verification: verifies.length > 0, fault: "none" },
    events,
    outcome,
    labels,
    warnings,
    totals: { steps: events.length, turns: turn, calls, attempts, laps, clock: events[events.length - 1].clock },
    source: { format: input.format, request, service: input.service, traces: input.traces, spans: spans.length, replayed: replay.length + roots.filter((span) => span.container).length, wallMs: C.round(facts.wallMs, 1), tokens: facts.tokens, errors: facts.errors.length, errorTokens: facts.errors.reduce((sum, span) => sum + span.tokens, 0), slowest: facts.slowest ? `${facts.slowest.name} (${C.round(facts.slowest.own, 1).toLocaleString("en-US")} ms own)` : "none" },
  };
}

export function parse(raw) {
  const parsed = C.parseAny(C.normalize(raw));
  if (isOtlp(parsed)) return compile(fromOtlp(parsed));
  const first = parsed.kind === "lines" ? parsed.records[0].value : parsed.value;
  if (Array.isArray(first)) throw C.fail("A JSON array of spans is not a supported format. Use one span per line (JSON Lines) or OTLP JSON.");
  if (!C.isObject(first) || C.own(first, "id") === undefined) throw C.fail("This is neither OTLP JSON (no resourceSpans) nor span JSON Lines (no \"id\" on the first record).");
  return compile(fromSpanLines(parsed));
}
