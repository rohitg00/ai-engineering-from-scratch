export const TRACE_LIMITS = { maxBytes: 2 * 1024 * 1024, maxSpans: 120, slots: 8 };

export const TRACE_SAMPLES = [
  {
    id: "debugger-regression",
    label: "Trace Debugger regression",
    note: "3 spans · 340 tokens · 300 wasted in failed draft retry",
    format: "jsonl",
    content: [
      '{"id": "root", "name": "Report pipeline", "start": 0, "end": 100, "status": "ok", "tokens": 0}',
      '{"id": "search", "parent": "root", "name": "Search docs", "start": 10, "end": 70, "status": "ok", "tokens": 40}',
      '{"id": "draft", "parent": "root", "name": "Draft retry", "start": 50, "end": 95, "status": "error", "tokens": 300}',
    ].join("\n"),
  },
  {
    id: "tool-retry-verify",
    label: "RAG + retry + verify",
    note: "8 spans · 1,180 tokens · tool timeout recovered, verified",
    format: "jsonl",
    content: [
      '{"id": "run", "name": "Summarize Q2 support tickets", "start": 0, "end": 1840, "status": "ok", "tokens": 0}',
      '{"id": "mem", "parent": "run", "name": "Load user memory", "start": 10, "end": 45, "status": "ok", "tokens": 0}',
      '{"id": "rag", "parent": "run", "name": "Vector retrieval: tickets_q2", "start": 50, "end": 260, "status": "ok", "tokens": 120}',
      '{"id": "m1", "parent": "run", "name": "Model plan turn 1", "start": 270, "end": 820, "status": "ok", "tokens": 410}',
      '{"id": "t1", "parent": "run", "name": "Tool sql.query (timeout)", "start": 830, "end": 1150, "status": "error", "tokens": 0}',
      '{"id": "t2", "parent": "run", "name": "Tool sql.query", "start": 1190, "end": 1310, "status": "ok", "tokens": 0}',
      '{"id": "m2", "parent": "run", "name": "Model final answer", "start": 1320, "end": 1760, "status": "ok", "tokens": 580}',
      '{"id": "v1", "parent": "run", "name": "Verify citations", "start": 1765, "end": 1835, "status": "ok", "tokens": 70}',
    ].join("\n"),
  },
  {
    id: "otlp-export",
    label: "OpenTelemetry OTLP JSON",
    note: "resourceSpans · gen_ai.usage tokens · error span",
    format: "otlp",
    content: JSON.stringify(
      {
        resourceSpans: [
          {
            scopeSpans: [
              {
                spans: [
                  {
                    traceId: "a1",
                    spanId: "00",
                    name: "agent.run",
                    startTimeUnixNano: "1780000000000000000",
                    endTimeUnixNano: "1780000000620000000",
                    status: { code: 2 },
                  },
                  {
                    traceId: "a1",
                    spanId: "01",
                    parentSpanId: "00",
                    name: "retrieve.kb",
                    startTimeUnixNano: "1780000000020000000",
                    endTimeUnixNano: "1780000000180000000",
                    status: { code: 1 },
                    attributes: [{ key: "gen_ai.operation.name", value: { stringValue: "retrieve" } }],
                  },
                  {
                    traceId: "a1",
                    spanId: "02",
                    parentSpanId: "00",
                    name: "execute_tool.billing_api",
                    startTimeUnixNano: "1780000000200000000",
                    endTimeUnixNano: "1780000000410000000",
                    status: { code: 2, message: "permission denied" },
                    attributes: [
                      { key: "gen_ai.operation.name", value: { stringValue: "execute_tool" } },
                      { key: "gen_ai.tool.name", value: { stringValue: "billing_api" } },
                    ],
                  },
                  {
                    traceId: "a1",
                    spanId: "03",
                    parentSpanId: "00",
                    name: "chat.completions",
                    startTimeUnixNano: "1780000000430000000",
                    endTimeUnixNano: "1780000000610000000",
                    status: { code: 2 },
                    attributes: [
                      { key: "gen_ai.operation.name", value: { stringValue: "chat" } },
                      { key: "gen_ai.usage.input_tokens", value: { intValue: "420" } },
                      { key: "gen_ai.usage.output_tokens", value: { intValue: "180" } },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      null,
      2,
    ),
  },
];

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finiteNumber(value, fallback = null) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function parseTimestamp(value) {
  const num = finiteNumber(value);
  if (num !== null) return num;
  if (typeof value === "string" && value.trim()) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

function otlpAttrValue(val) {
  if (!isObject(val)) return val;
  if (val.intValue !== undefined) return finiteNumber(val.intValue, 0);
  if (val.doubleValue !== undefined) return finiteNumber(val.doubleValue, 0);
  if (val.stringValue !== undefined) return String(val.stringValue);
  if (val.boolValue !== undefined) return Boolean(val.boolValue);
  return undefined;
}

function readOtlpAttributes(list) {
  const out = {};
  if (!Array.isArray(list)) return out;
  for (const item of list) {
    if (isObject(item) && typeof item.key === "string") out[item.key] = otlpAttrValue(item.value);
  }
  return out;
}

function toBigIntSafe(value) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isFinite(value)) return BigInt(Math.round(value));
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) return BigInt(value.trim());
  throw new Error("OTLP span is missing a valid nanosecond timestamp.");
}

export function fromOtlp(payloads) {
  const list = Array.isArray(payloads) ? payloads : [payloads];
  const rawSpans = [];
  for (const payload of list) {
    if (!isObject(payload) || !Array.isArray(payload.resourceSpans)) continue;
    for (const resource of payload.resourceSpans) {
      for (const scope of resource?.scopeSpans ?? []) {
        for (const span of scope?.spans ?? []) {
          if (isObject(span)) rawSpans.push(span);
        }
      }
    }
  }
  if (!rawSpans.length) throw new Error("OTLP JSON contains no spans.");
  const starts = rawSpans.map((span) => toBigIntSafe(span.startTimeUnixNano));
  const epoch = starts.reduce((min, value) => (value < min ? value : min), starts[0]);
  return rawSpans.map((span, idx) => {
    const attrs = readOtlpAttributes(span.attributes);
    const startNs = starts[idx];
    const endNs = span.endTimeUnixNano !== undefined ? toBigIntSafe(span.endTimeUnixNano) : startNs;
    const start = Math.round(Number(startNs - epoch) / 1e4) / 100;
    const end = Math.max(start, Math.round(Number(endNs - epoch) / 1e4) / 100);
    const tracePrefix = span.traceId ? `${span.traceId}:` : "";
    const id = tracePrefix + String(span.spanId ?? `span-${idx + 1}`);
    const parent = span.parentSpanId ? tracePrefix + String(span.parentSpanId) : undefined;
    const inTok = finiteNumber(attrs["gen_ai.usage.input_tokens"] ?? attrs["gen_ai.usage.prompt_tokens"], 0);
    const outTok = finiteNumber(attrs["gen_ai.usage.output_tokens"] ?? attrs["gen_ai.usage.completion_tokens"], 0);
    const totalTok = finiteNumber(attrs["gen_ai.usage.total_tokens"] ?? attrs["llm.usage.total_tokens"], null);
    const tokens = Math.max(0, totalTok !== null ? totalTok : inTok + outTok);
    const statusCode = span.status?.code;
    const isError = statusCode === 2 || statusCode === "STATUS_CODE_ERROR" || String(statusCode).toLowerCase() === "error";
    return {
      id,
      ...(parent ? { parent } : {}),
      name: String(span.name || `span-${idx + 1}`),
      start,
      end,
      status: isError ? "error" : "ok",
      tokens,
      kind: attrs["gen_ai.operation.name"] ? String(attrs["gen_ai.operation.name"]) : undefined,
      tool: attrs["gen_ai.tool.name"] ? String(attrs["gen_ai.tool.name"]) : undefined,
      errorMessage: span.status?.message || attrs["error.message"] || attrs["error.type"] || "",
      output: attrs["gen_ai.response.text"] || attrs["output"] || "",
      input: attrs["gen_ai.prompt"] || attrs["input"] || "",
    };
  });
}

function extractTokens(entry) {
  const direct = finiteNumber(entry.tokens, null);
  if (direct !== null) return direct;
  const usage = isObject(entry.usage) ? entry.usage : entry;
  const total = finiteNumber(usage.total_tokens ?? usage.totalTokens, null);
  if (total !== null) return total;
  const inp = finiteNumber(usage.input_tokens ?? usage.prompt_tokens ?? usage.inputTokens, 0);
  const out = finiteNumber(usage.output_tokens ?? usage.completion_tokens ?? usage.outputTokens, 0);
  return inp + out;
}

function extractStatus(entry) {
  if (typeof entry.status === "string") {
    const low = entry.status.trim().toLowerCase();
    if (["error", "err", "fail", "failed", "timeout", "denied", "rejected", "schema_error", "schema"].includes(low)) return "error";
    if (["ok", "success", "passed", "verified", "done"].includes(low)) return "ok";
    throw new Error(`unsupported status "${entry.status}"`);
  }
  if (entry.ok === false || entry.error) return "error";
  return "ok";
}

function normalizeGenericSpans(entries) {
  let cursor = 0;
  const rawStarts = [];
  const parsed = entries.map((entry, index) => {
    if (!isObject(entry)) throw new Error(`Entry ${index + 1} must be a JSON object.`);
    const id = String(entry.id ?? entry.span_id ?? entry.spanId ?? `span-${index + 1}`);
    const parentRaw = entry.parent ?? entry.parent_id ?? entry.parent_span_id ?? entry.parentSpanId;
    const parent = parentRaw !== undefined && parentRaw !== null && parentRaw !== "" ? String(parentRaw) : undefined;
    const name = String(entry.name ?? entry.title ?? entry.tool ?? entry.type ?? `Step ${index + 1}`);
    const sVal = parseTimestamp(entry.start ?? entry.start_ms ?? entry.start_time ?? entry.timestamp);
    const eVal = parseTimestamp(entry.end ?? entry.end_ms ?? entry.end_time);
    const durVal = finiteNumber(entry.duration ?? entry.duration_ms ?? entry.cost ?? entry.ms, null);
    let start;
    let end;
    if (sVal !== null && eVal !== null) {
      if (eVal < sVal) throw new Error(`Span "${id}" has end before start.`);
      start = sVal;
      end = eVal;
    } else if (sVal !== null && durVal !== null) {
      if (durVal < 0) throw new Error(`Span "${id}" has negative duration.`);
      start = sVal;
      end = sVal + durVal;
    } else if (durVal !== null) {
      if (durVal < 0) throw new Error(`Span "${id}" has negative duration.`);
      start = cursor;
      end = cursor + durVal;
      cursor = end;
    } else {
      start = cursor;
      end = cursor + 50;
      cursor = end;
    }
    rawStarts.push(start);
    const tokens = extractTokens(entry);
    if (!Number.isFinite(tokens) || tokens < 0) throw new Error(`Span "${id}" has negative or invalid tokens.`);
    const status = extractStatus(entry);
    const explicitError = entry.errorMessage ?? entry.error_message ?? (typeof entry.error === "string" && entry.error ? entry.error : undefined);
    const statusReason = typeof entry.status === "string" && status === "error" && entry.status.trim().toLowerCase() !== "error" ? entry.status.trim() : "";
    const errorMessage = String(explicitError ?? statusReason);
    return {
      id,
      ...(parent ? { parent } : {}),
      name,
      start,
      end,
      status,
      tokens,
      kind: entry.station ?? entry.kind ?? entry.type ?? undefined,
      tool: entry.tool ? String(entry.tool) : undefined,
      errorMessage,
      output: typeof entry.output === "string" ? entry.output : typeof entry.text === "string" ? entry.text : "",
      input: typeof entry.input === "string" ? entry.input : typeof entry.prompt === "string" ? entry.prompt : "",
    };
  });
  const minStart = rawStarts.length ? Math.min(...rawStarts) : 0;
  if (minStart > 1e9) {
    for (const span of parsed) {
      span.start = Math.round((span.start - minStart) * 100) / 100;
      span.end = Math.round((span.end - minStart) * 100) / 100;
    }
  }
  return parsed;
}

export function parseTraceInput(raw) {
  if (typeof raw !== "string" || !raw.trim()) {
    throw new Error("Trace input is empty. Drop a file or paste JSONL / OTLP JSON.");
  }
  if (raw.length > TRACE_LIMITS.maxBytes) {
    throw new Error("Trace exceeds 2 MB browser limit. Trim to a single agent run.");
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const whole = JSON.parse(trimmed);
      if (isObject(whole) && Array.isArray(whole.resourceSpans)) {
        return { format: "otlp", spans: fromOtlp([whole]) };
      }
      if (Array.isArray(whole)) {
        if (!whole.length) throw new Error("Trace JSON array is empty.");
        if (whole.every((item) => isObject(item) && Array.isArray(item.resourceSpans))) {
          return { format: "otlp", spans: fromOtlp(whole) };
        }
        return { format: "jsonl", spans: normalizeGenericSpans(whole) };
      }
      if (isObject(whole) && Array.isArray(whole.spans)) {
        if (!whole.spans.length) throw new Error("Trace spans array is empty.");
        return { format: "jsonl", spans: normalizeGenericSpans(whole.spans) };
      }
      if (isObject(whole) && Array.isArray(whole.events)) {
        if (!whole.events.length) throw new Error("Trace events array is empty.");
        return { format: "jsonl", spans: normalizeGenericSpans(whole.events) };
      }
      if (isObject(whole)) {
        return { format: "jsonl", spans: normalizeGenericSpans([whole]) };
      }
    } catch (err) {
      if (err instanceof Error && !/JSON/.test(err.message)) throw err;
    }
  }
  const lines = raw.split(/\r?\n/);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    let parsed;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new Error(`Invalid JSON on line ${i + 1}.`);
    }
    items.push(parsed);
  }
  if (!items.length) throw new Error("No JSON spans found.");
  if (items.every((item) => isObject(item) && Array.isArray(item.resourceSpans))) {
    return { format: "otlp", spans: fromOtlp(items) };
  }
  return { format: "jsonl", spans: normalizeGenericSpans(items) };
}

export function unionDuration(intervals) {
  if (!intervals.length) return 0;
  const sorted = intervals.slice().sort((a, b) => a[0] - b[0]);
  let total = 0;
  let start = sorted[0][0];
  let end = sorted[0][1];
  for (let i = 1; i < sorted.length; i++) {
    const [a, b] = sorted[i];
    if (a <= end) end = Math.max(end, b);
    else {
      total += end - start;
      start = a;
      end = b;
    }
  }
  return total + (end - start);
}

function validateAndAnalyze(spans) {
  const byId = new Map();
  const deduped = spans.map((span, idx) => {
    const id = byId.has(span.id) ? `${span.id}#${idx + 1}` : span.id;
    const item = { ...span, id, order: idx };
    byId.set(id, item);
    return item;
  });
  for (const span of deduped) {
    const seen = new Set([span.id]);
    let p = span.parent;
    while (p !== undefined) {
      if (seen.has(p)) throw new Error(`Span cycle detected at "${span.id}".`);
      seen.add(p);
      const node = byId.get(p);
      if (!node) break;
      p = node.parent;
    }
  }
  const childrenOf = new Map();
  for (const span of deduped) {
    if (span.parent && byId.has(span.parent)) {
      if (!childrenOf.has(span.parent)) childrenOf.set(span.parent, []);
      childrenOf.get(span.parent).push(span);
    }
  }
  const depthOf = (span) => {
    let d = 0;
    let p = span.parent;
    while (p && byId.has(p) && d < 32) {
      d += 1;
      p = byId.get(p).parent;
    }
    return d;
  };
  const rows = deduped.map((span) => {
    const kids = childrenOf.get(span.id) ?? [];
    const inclusive = Math.max(0, Math.round((span.end - span.start) * 100) / 100);
    const childTime = unionDuration(kids.map((c) => [c.start, c.end]));
    const exclusive = Math.max(0, Math.round((inclusive - childTime) * 100) / 100);
    return { ...span, depth: depthOf(span), childCount: kids.length, inclusive, exclusive };
  });
  const roots = rows.filter((s) => !s.parent || !byId.has(s.parent));
  const wallTime = Math.round(unionDuration((roots.length ? roots : rows).map((s) => [s.start, s.end])) * 100) / 100;
  const totalTokens = rows.reduce((sum, s) => sum + s.tokens, 0);
  const errorSpans = rows.filter((s) => s.status === "error");
  const errorTokens = errorSpans.reduce((sum, s) => sum + s.tokens, 0);
  const slowest = [...rows].sort((a, b) => b.exclusive - a.exclusive || a.order - b.order)[0] ?? null;
  return { rows, roots, wallTime, totalTokens, errorSpans, errorTokens, slowest };
}

export function classifySpan(span) {
  const kind = String(span.kind || "").trim().toLowerCase();
  if (kind === "intake" || kind === "request") return "intake";
  if (kind === "memory") return "memory";
  if (kind === "retrieval" || kind === "retrieve" || kind === "embeddings") return "retrieval";
  if (kind === "verifier" || kind === "verify" || kind === "guardrail") return "verifier";
  if (kind === "execute_tool" || kind === "tool" || kind === "tools" || kind === "function") return "tool";
  if (kind === "model" || kind === "llm" || kind === "chat" || kind === "text_completion" || kind === "generate_content") return "model";
  if (span.tool) return "tool";
  const name = String(span.name || "").toLowerCase();
  if (/\b(memory|mem\b|recall|preference|profile|session)/.test(name)) return "memory";
  if (/\b(retriev|search|rag\b|vector|embed|rerank|index|lookup|kb\b|knowledge|docs?\b|corpus|chunk)/.test(name)) return "retrieval";
  if (/\b(verif|guard|check|validat|judge|eval|audit|critic|safety|ground|fact|cit(e|ation))/.test(name)) return "verifier";
  if (/\b(tool|calc|sql\b|http\b|api\b|fetch|web\b|browser|bash|shell|mcp\b|exec|command|query|read_file|write_file|grep|code_run)/.test(name)) return "tool";
  if (/\b(model|llm\b|chat|complet|draft|plan|think|reason|generat|infer|prompt|answer|summar|synth|claude|gpt|gemini|llama|retry)/.test(name)) return "model";
  if (span.tokens > 0) return "model";
  return "tool";
}

function normalizeToolKey(span) {
  return String(span.tool || span.name || "").replace(/\s*\(?(timeout|retry|error|attempt\s*\d+)\)?/gi, "").trim().toLowerCase();
}

function classifyToolError(span) {
  const text = `${span.name} ${span.errorMessage || ""}`.toLowerCase();
  if (/\b(schema|malformed|parse|invalid.?arg|type.?error|json\b)/.test(text)) return "schema";
  if (/\b(denied|deny|permit|permission|unauthoriz|forbid|firewall|policy|blocked|403\b)/.test(text)) return "denied";
  return "timeout";
}

function shortTag(text, max = 24) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
}

export function compileTrace(raw, { filename = "" } = {}) {
  const { format, spans } = parseTraceInput(raw);
  const truncated = spans.length > TRACE_LIMITS.maxSpans;
  const bounded = truncated ? spans.slice(0, TRACE_LIMITS.maxSpans) : spans;
  const analysis = validateAndAnalyze(bounded);
  const wrapperRoots = new Set(
    analysis.roots
      .filter((root) => root.childCount > 0 && root.tokens === 0 && !root.kind && !root.tool)
      .map((root) => root.id),
  );
  const failedWrapper = analysis.roots.some((root) => wrapperRoots.has(root.id) && root.status === "error");
  const requestTitle =
    analysis.roots.find((r) => r.input)?.input ||
    (analysis.roots.length === 1 ? analysis.roots[0].name : "") ||
    filename ||
    `Imported ${format.toUpperCase()} trace (${bounded.length} spans)`;

  const active = analysis.rows
    .filter((row) => !wrapperRoots.has(row.id))
    .sort((a, b) => a.start - b.start || a.depth - b.depth || a.order - b.order);
  const stepsToRun = active.length ? active : analysis.rows;

  const events = [];
  const context = [];
  const contextLabels = {};
  const evidence = [];
  let clock = 0;
  let totalTokens = 0;
  let turn = 0;
  let calls = 0;
  let attempts = 0;
  let laps = 0;
  let verdict = null;
  let verifiedCurrentAnswer = false;
  let sawRetrieval = false;
  let sawTools = false;
  let sawVerifier = false;
  let lastToolError = false;
  let lastToolName = "";
  let lastToolEnd = -Infinity;
  let consecutiveAttempts = 0;
  let unrecoveredErrors = 0;
  let finalOutputText = "";

  const addCard = (prefix, label) => {
    const id = `${prefix}-${events.length + 1}`;
    contextLabels[id] = shortTag(label, 28);
    context.push(id);
    while (context.length > TRACE_LIMITS.slots) {
      const drop = context.findIndex((entry) => !entry.startsWith("req") && !entry.startsWith("doc"));
      context.splice(drop < 0 ? 1 : drop, 1);
    }
    return id;
  };

  const push = (type, station, cost, fields = {}) => {
    const ms = Math.max(0, Math.round(cost));
    const tok = Math.max(0, Math.round(fields.tokens || 0));
    clock += ms;
    totalTokens += tok;
    events.push({
      index: events.length,
      type,
      station,
      cost: ms,
      tokens: tok,
      totalTokens,
      clock,
      turn,
      laps,
      calls,
      attempts,
      context: context.slice(),
      evidence: evidence.slice(),
      verdict,
      ...fields,
    });
  };

  const reqId = addCard("req", requestTitle);
  push("intake", "intake", 0, {
    card: reqId,
    trace: `trace loaded: ${shortTag(requestTitle, 52)}`,
  });

  for (let i = 0; i < stepsToRun.length; i++) {
    const span = stepsToRun[i];
    const role = classifySpan(span);
    const dur = Math.max(1, Math.round(span.inclusive));
    const tokSuffix = span.tokens > 0 ? ` · ${span.tokens} tok` : "";
    const errSuffix = span.status === "error" ? (span.errorMessage ? ` · error: ${span.errorMessage}` : " · error") : "";

    if (span.output) {
      finalOutputText = span.output;
      if (role !== "verifier") {
        verifiedCurrentAnswer = false;
        if (verdict && verdict.ok) verdict = null;
      }
    }

    if (role !== "tool") {
      lastToolError = false;
      lastToolEnd = -Infinity;
    }
    if (role === "intake") continue;

    if (role === "memory") {
      const id = addCard("mem", span.name);
      push("memory", "memory", dur, {
        card: id,
        tokens: span.tokens,
        spanId: span.id,
        trace: `${span.name}${tokSuffix}${errSuffix}`,
      });
      continue;
    }

    if (role === "retrieval") {
      sawRetrieval = true;
      if (span.status === "error") {
        unrecoveredErrors += 1;
        push("retrieve-off", "retrieval", dur, {
          tokens: span.tokens,
          docs: [],
          spanId: span.id,
          trace: `${span.name} failed${tokSuffix}${errSuffix}`,
        });
      } else {
        const id = addCard("doc", span.name);
        evidence.push(shortTag(span.name, 22));
        push("retrieve", "retrieval", dur, {
          tokens: span.tokens,
          docs: [id],
          spanId: span.id,
          trace: `${span.name}${tokSuffix}`,
        });
      }
      continue;
    }

    if (role === "model") {
      turn += 1;
      if (turn > 1) laps += 1;
      verifiedCurrentAnswer = false;
      if (verdict && verdict.ok) verdict = null;
      const proposal = {
        kind: "answer",
        mode: span.status === "error" ? "error" : "trace",
        text: span.output || `${span.name} (${dur} ms${tokSuffix})`,
        claims: [],
        cites: [],
      };
      push("model", "model", dur, {
        tokens: span.tokens,
        spanId: span.id,
        proposal,
        trace: `turn ${turn}: ${span.name}${tokSuffix}${errSuffix}`,
      });
      if (span.status === "error") {
        unrecoveredErrors += 1;
        push("limit", "controller", 0, {
          spanId: span.id,
          trace: `model span failed (${span.tokens} failed tok)${span.errorMessage ? ": " + span.errorMessage : ""}`,
        });
      }
      continue;
    }

    if (role === "tool") {
      sawTools = true;
      const toolKey = normalizeToolKey(span);
      const isRetry = Boolean(lastToolError && toolKey && toolKey === lastToolName && span.start >= lastToolEnd && consecutiveAttempts < 3);
      if (!isRetry) {
        calls += 1;
        consecutiveAttempts = 0;
        lastToolName = toolKey;
      }
      consecutiveAttempts = Math.min(3, consecutiveAttempts + 1);
      attempts += 1;
      const errKind = span.status === "error" ? classifyToolError(span) : null;
      const schemaOk = errKind !== "schema";
      const permitOk = errKind !== "denied";

      if (isRetry) {
        push("backoff", "calculator", 0, {
          attempt: consecutiveAttempts - 1,
          spanId: span.id,
          trace: `retrying ${span.name} (attempt ${consecutiveAttempts})`,
        });
      }

      if (!isRetry || !schemaOk || !permitOk) {
        push("schema", "schema", 0, {
          ok: schemaOk,
          spanId: span.id,
          trace: schemaOk ? `${span.name}: schema ok` : `${span.name}: schema rejected${errSuffix}`,
        });
        if (!schemaOk) {
          unrecoveredErrors += 1;
          addCard("err", `${span.name} schema`);
          push("observe", "tools", dur, {
            tokens: span.tokens,
            observation: "schema",
            spanId: span.id,
            trace: `schema error returned (${dur} ms${tokSuffix})`,
          });
          lastToolError = false;
          lastToolEnd = -Infinity;
          continue;
        }
        push("permit", "permit", 0, {
          ok: permitOk,
          spanId: span.id,
          trace: permitOk ? `${span.name}: permitted` : `${span.name}: permission denied`,
        });
        if (!permitOk) {
          unrecoveredErrors += 1;
          addCard("err", `${span.name} denied`);
          push("observe", "tools", dur, {
            tokens: span.tokens,
            observation: "denied",
            spanId: span.id,
            trace: `denial returned (${dur} ms${tokSuffix})`,
          });
          lastToolError = false;
          lastToolEnd = -Infinity;
          continue;
        }
      }

      if (span.status === "error") {
        push("timeout", "calculator", dur, {
          attempt: consecutiveAttempts,
          tokens: span.tokens,
          spanId: span.id,
          trace: `${span.name} failed (attempt ${consecutiveAttempts}, ${dur} ms${tokSuffix})`,
        });
        const nextSpan = stepsToRun[i + 1];
        const nextIsSameTool = Boolean(
          nextSpan &&
          toolKey &&
          classifySpan(nextSpan) === "tool" &&
          normalizeToolKey(nextSpan) === toolKey &&
          nextSpan.start >= span.end &&
          consecutiveAttempts < 3,
        );
        lastToolError = true;
        lastToolEnd = span.end;
        if (!nextIsSameTool) {
          unrecoveredErrors += 1;
          addCard("err", `${span.name} failed`);
          push("observe", "tools", 0, {
            observation: "failed",
            spanId: span.id,
            trace: `tool error returned to model`,
          });
          lastToolError = false;
          lastToolEnd = -Infinity;
        }
      } else {
        push("execute", "calculator", dur, {
          attempt: consecutiveAttempts,
          tokens: span.tokens,
          result: { diff: span.tokens > 0 ? span.tokens : dur, pct: 0 },
          spanId: span.id,
          trace: `${span.name}: ok (${dur} ms${tokSuffix})`,
        });
        addCard("res", span.name);
        evidence.push(shortTag(span.name, 22));
        push("observe", "tools", 0, {
          observation: "result",
          spanId: span.id,
          trace: `observation added: ${shortTag(span.name, 32)}`,
        });
        lastToolError = false;
        lastToolEnd = -Infinity;
      }
      continue;
    }

    if (role === "verifier") {
      sawVerifier = true;
      const ok = span.status === "ok";
      verifiedCurrentAnswer = ok;
      verdict = {
        ok,
        code: ok ? "passed" : "rejected",
        note: span.errorMessage || (ok ? `${span.name} passed` : `${span.name} failed`),
        delta: ok ? 0 : 6,
      };
      push("verify", "verifier", dur, {
        tokens: span.tokens,
        verdict,
        spanId: span.id,
        trace: `${span.name}: ${ok ? "passed" : "rejected"}${tokSuffix}`,
      });
      if (!ok) {
        unrecoveredErrors += 1;
        addCard("fb", span.name);
        push("observe", "verifier", 0, {
          observation: "feedback",
          spanId: span.id,
          trace: `verifier feedback returned to model`,
        });
      }
    }
  }

  const lastActive = stepsToRun[stepsToRun.length - 1];
  const unrecoveredFailure =
    failedWrapper ||
    (lastActive && lastActive.status === "error") ||
    (unrecoveredErrors > 0 && !verifiedCurrentAnswer);

  let status;
  if (!failedWrapper && verifiedCurrentAnswer && (!lastActive || lastActive.status === "ok")) status = "verified";
  else if (unrecoveredFailure) status = "failed";
  else status = "unchecked";

  if (!verifiedCurrentAnswer && status === "unchecked") {
    push("bypass", "verifier", 0, { trace: sawVerifier ? "later output not verified · unchecked" : "no verifier span in trace · output unchecked" });
  }

  const errorSummary = analysis.errorSpans.length
    ? `${analysis.errorSpans.length} error span${analysis.errorSpans.length === 1 ? "" : "s"} (${analysis.errorTokens.toLocaleString("en-US")} failed tokens)`
    : "0 errors";
  const outputText =
    finalOutputText ||
    `Replayed ${analysis.rows.length} spans · ${analysis.wallTime} ms wall time · ${analysis.totalTokens.toLocaleString("en-US")} tokens · ${errorSummary}.`;
  const outcome = {
    status,
    text: outputText,
    proposal: status === "failed" ? null : { kind: "answer", mode: "trace", text: outputText, claims: [], cites: [] },
    correct: null,
  };

  push("exit", "exit", 0, { outcome, trace: `exit: ${status}` });

  return {
    config: {
      retrieval: sawRetrieval,
      tools: sawTools,
      verification: sawVerifier,
      fault: "none",
    },
    events,
    outcome,
    totals: {
      steps: events.length,
      turns: turn,
      calls,
      attempts,
      laps,
      clock,
      tokens: analysis.totalTokens,
      wallTime: analysis.wallTime,
      errors: analysis.errorSpans.length,
      errorTokens: analysis.errorTokens,
      slowest: analysis.slowest ? `${analysis.slowest.name} (${analysis.slowest.exclusive} ms own)` : null,
    },
    source: {
      kind: "trace",
      format,
      filename,
      request: requestTitle,
      spanCount: analysis.rows.length,
      truncated,
      contextLabels,
      wallTime: analysis.wallTime,
      totalTokens: analysis.totalTokens,
      errorCount: analysis.errorSpans.length,
      errorTokens: analysis.errorTokens,
      slowest: analysis.slowest ? `${analysis.slowest.name} (${analysis.slowest.exclusive} ms own)` : "none",
    },
  };
}
