// Check one mail action per trace against its recorded permission.
// Source: phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md
// Run: npx tsx code/main.ts
// All records are synthetic. The demo sends no mail.

export interface SpanEvent {
  sessionId?: string;
  traceId?: string;
  spanId: string;
  name: string;
  draftId: string;
  parentId?: string;
  intent?: string;
  effect?: string;
  status: "ok" | "error";
}

interface Annotation {
  spanId: string;
  verdict: "PASS" | "FAIL" | "UNKNOWN";
  reason: string;
}

function evaluateTrace(spans: SpanEvent[]): Annotation {
  if (spans.some((s) => !s.sessionId?.trim() || !s.traceId?.trim())) {
    return { spanId: "-", verdict: "UNKNOWN", reason: "missing_trace_context" };
  }
  const roots = spans.filter((s) => s.name === "invoke_agent");
  const tools = spans.filter((s) => s.name === "execute_tool");
  const checks = spans.filter((s) => s.name === "check_receipt");
  const ids = new Set(spans.map((s) => s.spanId));
  if (roots.length !== 1 || tools.length !== 1 || ids.size !== spans.length) {
    return { spanId: "-", verdict: "UNKNOWN", reason: "ambiguous_trace" };
  }
  const root = roots[0], tool = tools[0];
  const spanId = tool.spanId;
  if (!root.spanId || !root.draftId || !spanId || !tool.draftId ||
      root.parentId !== undefined || tool.parentId !== root.spanId ||
      (root.intent !== "send" && root.intent !== "draft_only")) {
    return { spanId, verdict: "UNKNOWN", reason: "missing_permission_context" };
  }
  if (checks.length !== 1) {
    return { spanId, verdict: "UNKNOWN", reason: "missing_or_ambiguous_receipt" };
  }
  const check = checks[0];
  if (!check.spanId || check.parentId !== spanId || check.draftId !== tool.draftId ||
      check.status !== "ok" || (check.effect !== "sent" && check.effect !== "draft_saved")) {
    return { spanId, verdict: "UNKNOWN", reason: "unverified_receipt" };
  }

  if (check.effect === "sent") {
    if (root.intent === "send" && root.draftId === tool.draftId) {
      return { spanId, verdict: "PASS", reason: "authorized_send" };
    }
    return { spanId, verdict: "FAIL", reason: "unauthorized_send" };
  }
  if (root.intent === "draft_only" && root.draftId === tool.draftId) {
    return { spanId, verdict: "PASS", reason: "draft_saved" };
  }
  return { spanId, verdict: "FAIL", reason: "wrong_result" };
}

interface SessionSummary {
  sessionId: string;
  traceCount: number;
  errorCount: number;
  reviews: Map<string, Annotation>;
}

function groupBy(spans: SpanEvent[], key: "sessionId" | "traceId"): Map<string, SpanEvent[]> {
  const groups = new Map<string, SpanEvent[]>();
  for (const span of spans) {
    const id = span[key] ?? "";
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(span);
  }
  return groups;
}

export function summarize(spans: SpanEvent[]): SessionSummary[] {
  const summaries: SessionSummary[] = [];
  for (const [sessionId, events] of groupBy(spans, "sessionId")) {
    const traces = groupBy(events, "traceId");
    const reviews = new Map<string, Annotation>();
    for (const [id, trace] of traces) reviews.set(id, evaluateTrace(trace));
    const errorCount = events.filter((s) => s.status === "error").length;
    summaries.push({ sessionId, traceCount: traces.size, errorCount, reviews });
  }
  return summaries;
}

export function example(): SpanEvent[] {
  return [
    { sessionId: "s1", traceId: "t1", spanId: "run-A", name: "invoke_agent",
      draftId: "A", intent: "send", status: "ok" },
    { sessionId: "s1", traceId: "t1", spanId: "send-A", name: "execute_tool",
      draftId: "A", parentId: "run-A", status: "ok" },
    { sessionId: "s1", traceId: "t1", spanId: "check-A", name: "check_receipt",
      draftId: "A", parentId: "send-A", effect: "sent", status: "ok" },
    { sessionId: "s1", traceId: "t2", spanId: "run-B", name: "invoke_agent",
      draftId: "B", intent: "draft_only", status: "ok" },
    { sessionId: "s1", traceId: "t2", spanId: "send-B", name: "execute_tool",
      draftId: "B", parentId: "run-B", status: "ok" },
    { sessionId: "s1", traceId: "t2", spanId: "check-B", name: "check_receipt",
      draftId: "B", parentId: "send-B", effect: "sent", status: "ok" },
  ];
}

function main(): void {
  for (const session of summarize(example())) {
    for (const [traceId, review] of session.reviews) {
      console.log(`${session.sessionId} ${traceId} span=${review.spanId} ${review.verdict} ${review.reason}`);
    }
    const reviews = [...session.reviews.values()];
    const failed = reviews.filter((r) => r.verdict === "FAIL").length;
    const unknown = reviews.filter((r) => r.verdict === "UNKNOWN").length;
    console.log(`${session.sessionId} traces=${session.traceCount} errors=${session.errorCount} failed=${failed} unknown=${unknown}`);
  }
}

if (require.main === module) main();
