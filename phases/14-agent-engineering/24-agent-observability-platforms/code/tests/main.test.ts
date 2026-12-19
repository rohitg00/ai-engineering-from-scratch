import assert from "node:assert/strict";
import test from "node:test";
import { example, summarize, type SpanEvent } from "../main";

function review(spans: SpanEvent[], id = "t2") {
  return summarize(spans)[0].reviews.get(id)!;
}

test("successful calls can violate permission", () => {
  const [session] = summarize(example());
  assert.equal(session.traceCount, 2);
  assert.equal(session.errorCount, 0);
  assert.deepEqual(session.reviews.get("t1"), { spanId: "send-A", verdict: "PASS", reason: "authorized_send" });
  assert.deepEqual(session.reviews.get("t2"), { spanId: "send-B", verdict: "FAIL", reason: "unauthorized_send" });
});

test("arrival order does not select the permission", () => {
  assert.equal(review(example().reverse()).verdict, "FAIL");
});

test("missing receipt is unknown", () => {
  assert.equal(review(example().slice(0, -1)).verdict, "UNKNOWN");
});

test("invalid receipt is unknown", () => {
  for (const change of [{ draftId: "A" }, { parentId: "send-A" }, { status: "error" }, { effect: "pending" }]) {
    const spans = example();
    Object.assign(spans[5], change);
    assert.equal(review(spans).verdict, "UNKNOWN");
  }
});

test("failed tool can still send", () => {
  const spans = example();
  spans[4].status = "error";
  assert.equal(summarize(spans)[0].errorCount, 1);
  assert.equal(review(spans).reason, "unauthorized_send");
});

test("authorization is specific to one draft", () => {
  const spans = example();
  spans[0].draftId = "B";
  assert.equal(review(spans, "t1").reason, "unauthorized_send");
});

test("draft_saved satisfies draft_only", () => {
  const spans = example();
  spans[5].effect = "draft_saved";
  assert.equal(review(spans).verdict, "PASS");
});

test("receipt in another session cannot complete a trace", () => {
  const spans = example();
  spans[5].sessionId = "s2";
  assert.deepEqual(summarize(spans).map((s) => s.reviews.get("t2")?.verdict), ["UNKNOWN", "UNKNOWN"]);
});

test("ambiguous tool calls require review", () => {
  const spans = example();
  spans.push(spans[4]);
  assert.equal(review(spans).verdict, "UNKNOWN");
});

test("missing permission or duplicate ID is unknown", () => {
  for (const change of [{ draftId: "" }, { intent: undefined }, { spanId: "send-B" }]) {
    const spans = example();
    Object.assign(spans[3], change);
    assert.equal(review(spans).verdict, "UNKNOWN");
  }
});

test("save does not complete a send request", () => {
  const spans = example();
  spans[2].effect = "draft_saved";
  assert.equal(review(spans, "t1").verdict, "FAIL");
});

test("complete spans need session and trace IDs", () => {
  for (const key of ["sessionId", "traceId"] as const) {
    for (const value of ["", "   ", undefined]) {
      const spans = example().slice(0, 3);
      for (const span of spans) span[key] = value;
      const [result] = summarize(spans)[0].reviews.values();
      assert.equal(result.verdict, "UNKNOWN");
    }
  }
});
