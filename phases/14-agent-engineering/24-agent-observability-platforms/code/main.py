"""Check one mail action per trace against its recorded permission.
Source: phases/14-agent-engineering/24-agent-observability-platforms/docs/en.md
Run: python3 code/main.py
All records are synthetic. The demo sends no mail.
"""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass


@dataclass
class SpanEvent:
    session_id: str | None
    trace_id: str | None
    span_id: str
    name: str
    draft_id: str
    parent_id: str | None = None
    intent: str | None = None
    effect: str | None = None
    status: str = "ok"


@dataclass
class Annotation:
    span_id: str
    verdict: str
    reason: str


def evaluate_trace(spans: list[SpanEvent]) -> Annotation:
    if any(not (s.session_id or "").strip() or not (s.trace_id or "").strip() for s in spans):
        return Annotation("-", "UNKNOWN", "missing_trace_context")
    roots = [s for s in spans if s.name == "invoke_agent"]
    tools = [s for s in spans if s.name == "execute_tool"]
    checks = [s for s in spans if s.name == "check_receipt"]
    if len(roots) != 1 or len(tools) != 1 or len({s.span_id for s in spans}) != len(spans):
        return Annotation("-", "UNKNOWN", "ambiguous_trace")
    root, tool = roots[0], tools[0]
    if (not root.span_id or not root.draft_id or not tool.span_id or not tool.draft_id
            or root.parent_id is not None or tool.parent_id != root.span_id
            or root.intent not in ("send", "draft_only")):
        return Annotation(tool.span_id, "UNKNOWN", "missing_permission_context")
    if len(checks) != 1:
        return Annotation(tool.span_id, "UNKNOWN", "missing_or_ambiguous_receipt")
    check = checks[0]
    if (not check.span_id or check.parent_id != tool.span_id or check.draft_id != tool.draft_id
            or check.status != "ok" or check.effect not in ("sent", "draft_saved")):
        return Annotation(tool.span_id, "UNKNOWN", "unverified_receipt")

    if check.effect == "sent":
        if root.intent == "send" and root.draft_id == tool.draft_id:
            return Annotation(tool.span_id, "PASS", "authorized_send")
        return Annotation(tool.span_id, "FAIL", "unauthorized_send")
    if root.intent == "draft_only" and root.draft_id == tool.draft_id:
        return Annotation(tool.span_id, "PASS", "draft_saved")
    return Annotation(tool.span_id, "FAIL", "wrong_result")


@dataclass
class SessionSummary:
    session_id: str
    trace_count: int
    error_count: int
    reviews: dict[str, Annotation]


def summarize(spans: list[SpanEvent]) -> list[SessionSummary]:
    sessions = defaultdict(lambda: defaultdict(list))
    for span in spans:
        sessions[span.session_id or ""][span.trace_id or ""].append(span)

    summaries = []
    for session_id, traces in sessions.items():
        reviews = {tid: evaluate_trace(events) for tid, events in traces.items()}
        errors = sum(s.status == "error" for events in traces.values() for s in events)
        summaries.append(SessionSummary(session_id, len(traces), errors, reviews))
    return summaries


def example() -> list[SpanEvent]:
    return [
        SpanEvent("s1", "t1", "run-A", "invoke_agent", "A", intent="send"),
        SpanEvent("s1", "t1", "send-A", "execute_tool", "A", "run-A"),
        SpanEvent("s1", "t1", "check-A", "check_receipt", "A", "send-A", effect="sent"),
        SpanEvent("s1", "t2", "run-B", "invoke_agent", "B", intent="draft_only"),
        SpanEvent("s1", "t2", "send-B", "execute_tool", "B", "run-B"),
        SpanEvent("s1", "t2", "check-B", "check_receipt", "B", "send-B", effect="sent"),
    ]


def main() -> None:
    for session in summarize(example()):
        for trace_id, review in session.reviews.items():
            print(f"{session.session_id} {trace_id} span={review.span_id} "
                  f"{review.verdict} {review.reason}")
        verdicts = [r.verdict for r in session.reviews.values()]
        print(f"{session.session_id} traces={session.trace_count} errors={session.error_count} "
              f"failed={verdicts.count('FAIL')} unknown={verdicts.count('UNKNOWN')}")


if __name__ == "__main__":
    main()
