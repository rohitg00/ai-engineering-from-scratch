import * as C from "../machine-import/core.mjs";

export const SHOWN_STEPS = 3;
export const REQUIRED = ["completed", "total_input_tokens", "total_output_tokens", "output_throughput", "median_ttft_ms", "median_tpot_ms"];

const n = (value) => Math.round(value).toLocaleString("en-US");
const ms = (value) => `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })} ms`;

export function runOf(record, line) {
  const where = line ? `Line ${line}` : "The record";
  if (!C.isObject(record)) throw C.fail(`${where} is not a JSON object.`);
  const missing = REQUIRED.filter((key) => C.finite(C.own(record, key)) === null);
  if (missing.length) throw C.fail(`${where} has no ${missing.join(", ")}. Expected one result record from the SGLang serving benchmark (--output-file).`);
  const info = C.own(record, "server_info");
  if (!C.isObject(info)) throw C.fail(`${where} has no server_info object, so the KV pool size is unknown. Run the benchmark against a live SGLang server.`);
  const pool = C.finite(C.own(info, "max_total_num_tokens"));
  if (!pool || pool <= 0) throw C.fail(`${where}: server_info has no max_total_num_tokens, the KV pool size in tokens.`);
  const completed = C.finite(record.completed);
  if (!(completed > 0)) throw C.fail(`${where}: completed is ${record.completed}, so no request finished.`);
  const warnings = [];
  const fixed = C.finite(C.own(record, "max_concurrency"));
  const measured = C.finite(C.own(record, "concurrency"));
  let users = fixed !== null && fixed > 0 ? Math.round(fixed) : null;
  if (users === null) {
    if (!(measured > 0)) throw C.fail(`${where} has neither max_concurrency nor a measured concurrency.`);
    users = Math.max(1, Math.round(measured));
    warnings.push(`The run set a request rate, not a fixed number of users. The replay uses the measured average concurrency, ${users}.`);
  }
  const chunk = C.finite(C.own(info, "chunked_prefill_size"));
  const ttft = C.finite(record.median_ttft_ms);
  const tpot = C.finite(record.median_tpot_ms);
  const tokS = C.finite(record.output_throughput);
  if (ttft < 0 || tpot < 0 || tokS < 0) throw C.fail(`${where} has a negative time or throughput.`);
  const input = Math.round(record.total_input_tokens / completed);
  const output = Math.round(record.total_output_tokens / completed);
  if (input < 1 || output < 1) throw C.fail(`${where}: fewer than one input or output token per request.`);
  if (input + output > pool) warnings.push(`The average request needs ${n(input + output)} tokens, more than the ${n(pool)}-token pool. Request lengths must have varied, so the replay shows no admission estimate; the measured numbers still hold.`);
  const range = C.finite(C.own(record, "random_range_ratio"));
  if (C.own(record, "dataset_name") !== "random" || range !== 1) warnings.push(`Requests in this run had different lengths. The replay uses the averages: ${n(input)} tokens in, ${n(output)} out.`);
  if (String(C.own(record, "dataset_name") || "").includes("prefix")) warnings.push("The record does not say how many prompt tokens the radix cache matched, so the replay shows no match step.");
  return {
    line: line || 1,
    model: C.clip(C.own(info, "served_model_name") || C.own(info, "model_path") || "model not named", 64),
    version: C.clip(C.own(info, "version") || "", 16),
    kvDtype: C.clip(C.own(info, "kv_cache_dtype") || "auto", 24),
    frac: C.finite(C.own(info, "mem_fraction_static")),
    radix: C.own(info, "disable_radix_cache") !== true,
    graphs: C.own(info, "disable_cuda_graph") !== true,
    pool: Math.round(pool),
    chunk: chunk && chunk > 0 ? Math.round(chunk) : null,
    users,
    completed: Math.round(completed),
    input,
    output,
    ttft: C.round(ttft, 2),
    tpot: C.round(tpot, 2),
    p99ttft: C.finite(C.own(record, "p99_ttft_ms")),
    tokS: C.round(tokS, 2),
    duration: C.finite(C.own(record, "duration")),
    warnings,
  };
}

export function simulateRun(run, gpu, cells, bandwidth) {
  const need = run.input + run.output;
  const estimated = run.pool >= need;
  const fits = estimated ? Math.floor(run.pool / need) : null;
  const running = estimated ? Math.min(run.users, fits) : run.users;
  const queued = run.users - running;
  const others = Math.max(0, running - 1);
  const events = [];
  const state = { tokens: 0, poolUsed: 0, mine: 0, reused: 0, step: 0, out: 0, chunk: 0, waiting: 0, clock: null };
  const push = (type, station, trace, fields = {}) => events.push({ index: events.length, type, station, trace, ...state, ...fields });
  push("arrive", "ingress", "a request from your benchmark run arrives", { lamp: "ok" });
  state.tokens = run.input;
  push("tokenize", "tokenizer", `the tokenizer turns the text into ${n(run.input)} token ids (the run's average)`, { lamp: "ok" });
  const othersUsed = others * need;
  state.poolUsed = othersUsed;
  if (queued > 0) {
    state.waiting = queued;
    state.poolUsed = running * need;
    push("queue", "scheduler", `the ${n(run.pool)}-token pool holds ${n(fits)} requests of ${n(need)} tokens, so ${n(running)} run and ${n(queued)} wait: this request waits for a slot`, { lamp: "bad", poolFull: true });
    state.poolUsed = othersUsed;
  }
  state.waiting = 0;
  state.mine = Math.min(need, run.pool);
  state.poolUsed = estimated ? Math.min(run.pool, othersUsed + need) : run.pool;
  if (estimated) push("admit", "scheduler", `admitted: ${n(need)} tokens reserved, ${n(state.poolUsed)} of ${n(run.pool)} pool tokens in use (${Math.round((state.poolUsed / run.pool) * 100)}%), ${n(Math.max(1, running))} running`, { lamp: queued > 0 ? "bad" : "ok" });
  else push("admit", "scheduler", `admitted: the average request needs ${n(need)} tokens, more than the ${n(run.pool)}-token pool, yet the run completed, so the page does not estimate how many ran at once`, { lamp: "bad" });
  push("send", "link", `the ${n(run.input)} token ids go to the GPU`, { lamp: "ok" });
  const chunks = run.chunk ? Math.max(1, Math.ceil(run.input / run.chunk)) : 1;
  for (let i = 0; i < chunks; i++) {
    const size = run.chunk ? Math.min(run.chunk, run.input - i * run.chunk) : run.input;
    state.chunk = i + 1;
    push("prefill", "sms", `prefill ${chunks > 1 ? `chunk ${i + 1} of ${chunks}` : "pass"}: ${n(size)} tokens; their keys and values go to the pool`, { chunks, size, lamp: "ok" });
  }
  state.chunk = 0;
  state.out = 1;
  state.clock = run.ttft;
  push("first", "sms", `the first token came after ${ms(run.ttft)} (median, your run)`, { lamp: queued > 0 ? "bad" : "ok" });
  const shown = Math.min(SHOWN_STEPS, run.output - 1);
  for (let k = 1; k <= shown; k++) {
    state.step = k;
    state.out = k + 1;
    state.clock = C.round(run.ttft + k * run.tpot, 2);
    push("decode", "weights", `decode step ${k}: ${n(Math.max(1, running))} token${running === 1 ? "" : "s"}, one per running request; ${ms(run.tpot)} per step (median, your run)`, { lamp: "ok" });
  }
  if (run.output - 1 > shown) {
    state.step = run.output - 1;
    state.out = run.output;
    state.clock = C.round(run.ttft + (run.output - 1) * run.tpot, 2);
    push("decode-rest", "weights", `decode steps ${shown + 1} to ${run.output - 1}: the same step ${n(run.output - 1 - shown)} more times`, { lamp: "ok" });
  }
  push("detok", "detok", `the detokenizer turns ${n(run.output)} token ids back into text`, { lamp: "ok" });
  const status = queued > 0 ? "queued" : "served";
  let summary = "Served without a wait.";
  if (!estimated) summary = "The average request is larger than the pool, so the page does not estimate admission.";
  else if (status === "queued") summary = `The pool of ${n(run.pool)} tokens holds ${n(fits)} requests, so ${n(queued)} of ${n(run.users)} waited.`;
  const text = `${summary} Your run: ${run.tokS.toLocaleString("en-US")} output tok/s, median first token ${ms(run.ttft)}, median ${ms(run.tpot)} per token, ${n(run.completed)} requests.`;
  const outcome = { status, flags: status === "queued" ? ["queued"] : [], measured: true, text };
  state.poolUsed = othersUsed;
  state.mine = 0;
  push("exit", "ingress", `exit: ${status}, ${run.tokS.toLocaleString("en-US")} output tok/s for all ${n(run.users)} users`, { outcome, lamp: status === "served" ? "ok" : "bad" });
  const point = { x: run.users, tokS: run.tokS, ttft: run.ttft, tpot: run.tpot };
  const admission = { need, fits, running, queued, users: run.users, matched: 0, prefixFits: null, used: Math.min(run.pool, running * need), input: run.input, output: run.output, own: need };
  const decode = { tokensPerStep: Math.max(1, running), weightsGB: null, kvGB: null, readGB: null, floorMs: null, tpot: run.tpot, share: null, effectiveGBs: null, basis: "the record has no weight size, so the page does not split the step into weight read and compute", bandwidth };
  const memory = { totalGiB: null, weightsGiB: null, kvGiB: null, restGiB: null, cells, weightCells: 0, kvCells: cells, restCells: 0 };
  const sim = {
    config: { gpu, dtype: run.kvDtype, frac: run.frac === null ? "" : String(run.frac), graphs: run.graphs, workload: "unique", users: run.users, shared: 0, radix: run.radix, clock: "cool" },
    events,
    outcome,
    run: null,
    point,
    pool: run.pool,
    memory,
    admission,
    decode,
    launch: null,
    imported: run,
    totals: { steps: events.length, chunks, prefill: run.input, pool: run.pool, running, queued, usage: C.round(admission.used / run.pool, 3), tokS: run.tokS, ttft: run.ttft, tpot: run.tpot, share: null },
  };
  sim.serve = { machine: gpu, model: run.model, prefillTokens: run.input, prefillChunks: chunks, decodeTokens: run.output, tokensPerStep: decode.tokensPerStep, kvPagesUsed: admission.used, kvPagesTotal: run.pool, kvPageTokens: 1, running, waiting: queued, weightReadShare: null, computeShare: null, bandwidthGBs: null, peakGBs: bandwidth, stepMs: run.tpot, firstTokenMs: run.ttft, tokS: run.tokS, source: `your file, line ${run.line}` };
  return sim;
}

export function parse(raw) {
  const parsed = C.parseAny(C.nonFiniteToNull(C.normalize(raw)));
  let records;
  if (parsed.kind === "lines") records = parsed.records;
  else if (Array.isArray(parsed.value)) records = parsed.value.map((value, i) => ({ line: null, value, item: i + 1 }));
  else records = [{ line: null, value: parsed.value }];
  if (!records.length) throw C.fail("The file holds an empty list.");
  if (C.isObject(records[0].value) && Array.isArray(C.own(records[0].value, "resourceSpans"))) throw C.fail("This is an OpenTelemetry trace. Load it on the agent machine; this machine reads serving benchmark results.");
  const runs = records.map((record) => runOf(record.value, record.line));
  const chosen = runs[runs.length - 1];
  const warnings = chosen.warnings.slice();
  if (runs.length > 1) warnings.unshift(`The file holds ${runs.length} benchmark records. Replaying the last one (concurrency ${chosen.users}).`);
  return { kind: "gpu-run", runs: runs.length, run: chosen, warnings };
}
