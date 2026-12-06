const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const core = () => import(path.join(root, 'scripts', 'machine-import', 'core.mjs'));
const agent = () => import(path.join(root, 'scripts', 'agent-machine', 'import.mjs'));
const gpu = () => import(path.join(root, 'scripts', 'gpu-machine', 'import.mjs'));
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8');
const types = (run) => run.events.map((event) => event.type).join(' ');
const lines = (...rows) => rows.map((row) => JSON.stringify(row)).join('\n');
const span = (id, extra = {}) => ({ id, name: id, start: 0, end: 10, status: 'ok', tokens: 0, ...extra });
const NS = 1781596800000000000n;
const otlp = (spans, resource = {}) => JSON.stringify({ resourceSpans: [{ resource, scopeSpans: [{ spans }] }] });
const ospan = (spanId, startMs, endMs, extra = {}) => ({ traceId: 'aa', spanId, name: spanId, startTimeUnixNano: String(NS + BigInt(Math.round(startMs * 1e6))), endTimeUnixNano: endMs === null ? undefined : String(NS + BigInt(Math.round(endMs * 1e6))), ...extra });
const op = (name) => ({ key: 'gen_ai.operation.name', value: { stringValue: name } });
const usage = (input, output) => [{ key: 'gen_ai.usage.input_tokens', value: { intValue: String(input) } }, { key: 'gen_ai.usage.output_tokens', value: { intValue: String(output) } }];

test('the core strips a BOM, folds CRLF and rejects empty or oversized input', async () => {
  const C = await core();
  assert.equal(C.normalize('﻿{"a":1}\r\n{"a":2}\r'), '{"a":1}\n{"a":2}\n');
  assert.throws(() => C.normalize('  \n '), /empty/);
  assert.throws(() => C.normalize(42), /not text/);
  assert.throws(() => C.normalize('x'.repeat(C.LIMITS.bytes + 1)), /larger than 4 MB/);
  assert.throws(() => C.normalize('é'.repeat(C.LIMITS.bytes / 2 + 1)), /larger than/);
});

test('the core tells a JSON document from JSON Lines and names the failing line', async () => {
  const C = await core();
  assert.equal(C.parseAny('{\n  "a": 1\n}').kind, 'document');
  assert.equal(C.parseAny('{"a":1}\n{"a":2}\n').records.length, 2);
  assert.throws(() => C.parseAny('{\n  "a": [\n    {,}\n  ]\n}'), /not valid JSON \(line 3\)/);
  assert.throws(() => C.parseAny('{"a":1}\n{"a":2}\n{"a":'), /Line 3 is cut off/);
  assert.throws(() => C.parseAny('{"a":1}\nnope\n{"a":3}\n'), /Line 2 is not valid JSON/);
  assert.throws(() => C.parseAny('hello'), /does not start with/);
  assert.throws(() => C.parseAny('['.repeat(100) + ']'.repeat(100)), /nests deeper/);
});

test('the core maps bare NaN and Infinity to null outside strings only', async () => {
  const C = await core();
  const out = JSON.parse(C.nonFiniteToNull('{"r": Infinity, "s": -Infinity, "n": NaN, "t": "Infinity \\" NaN"}'));
  assert.deepEqual(out, { r: null, s: null, n: null, t: 'Infinity " NaN' });
});

test('the core reads 64-bit nanoseconds without losing precision and clips control characters', async () => {
  const C = await core();
  const a = C.bigIntOf('1781596800000000001');
  const b = C.bigIntOf('1781596800001500001');
  assert.equal(C.msBetween(a.value, b.value), 1.5);
  assert.equal(C.bigIntOf(1781596800000000001).exact, false);
  assert.equal(C.bigIntOf('-5'), null);
  assert.equal(C.clip('a\u0000b\n\tc  d'), 'a b c d');
  assert.equal(C.clip('x'.repeat(500)).length, C.LIMITS.text);
});

test('the shipped span JSON Lines sample replays every station and matches the trace debugger totals', async () => {
  const A = await agent();
  const run = A.parse(read('scripts', 'agent-machine', 'samples', 'agent-spans.jsonl'));
  assert.equal(types(run), 'intake memory retrieve model timeout backoff execute observe model verify observe model verify exit');
  assert.deepEqual([run.source.spans, run.source.tokens, run.source.wallMs, run.source.errors], [10, 2168, 5910, 2]);
  assert.equal(run.outcome.status, 'verified');
  assert.equal(run.source.slowest, 'percent_change (2,000 ms own)');
  const backoff = run.events.find((event) => event.type === 'backoff');
  assert.equal(backoff.cost, 500);
  assert.equal(run.events.find((event) => event.type === 'execute').attempt, 2);
  assert.deepEqual([run.totals.calls, run.totals.turns], [1, 3]);
  assert.deepEqual(run.warnings, []);
});

test('the shipped OTLP sample counts gen_ai usage and shows a denied tool, a timeout and a retry', async () => {
  const A = await agent();
  const run = A.parse(read('scripts', 'agent-machine', 'samples', 'agent-otlp.json'));
  assert.equal(types(run), 'intake retrieve model tool-error observe model timeout backoff execute observe model bypass exit');
  assert.deepEqual([run.source.tokens, run.source.wallMs, run.source.errors, run.source.service], [2544, 4312, 2, 'invoice-agent']);
  assert.equal(run.outcome.status, 'unchecked');
  assert.match(run.events.find((event) => event.type === 'tool-error').trace, /billing scope not granted/);
});

test('the agent trace debugger project samples load with its totals', async () => {
  const A = await agent();
  const dir = ['projects', 'agent-trace-debugger', 'solution', 'samples'];
  const trace = A.parse(read(...dir, 'trace.jsonl'));
  assert.deepEqual([trace.source.tokens, trace.source.wallMs, trace.source.errors], [340, 100, 1]);
  assert.equal(types(trace), 'intake span span bypass exit');
  const before = A.parse(read(...dir, 'before.jsonl'));
  assert.deepEqual([before.source.tokens, before.source.errors], [140, 0]);
  const exported = A.parse(read(...dir, 'otlp.json'));
  assert.deepEqual([exported.source.tokens, exported.source.wallMs, exported.source.errors], [60, 15, 1]);
  assert.equal(exported.outcome.status, 'failed');
});

test('span JSON Lines follows the debugger contract and names the line that breaks it', async () => {
  const A = await agent();
  assert.throws(() => A.parse(lines(span('a'), span('a'))), /Line 2: span id "a" is already used on line 1/);
  assert.throws(() => A.parse(lines(span('a', { parent: 'zz' }))), /parent "zz" is not in the file/);
  assert.throws(() => A.parse(lines(span('a', { parent: 'b' }), span('b', { parent: 'a' }))), /loop/);
  assert.throws(() => A.parse(lines(span('a', { parent: 'a' }))), /loop/);
  assert.throws(() => A.parse(lines(span('a', { start: 5, end: 1 }))), /"end" is before "start"/);
  assert.throws(() => A.parse(lines(span('a', { tokens: -1 }))), /negative/);
  assert.throws(() => A.parse(lines(span('a', { status: 'unset' }))), /"status" must be "ok" or "error"/);
  assert.throws(() => A.parse(lines(span('a', { op: 'think' }))), /"op" must be one of/);
  assert.throws(() => A.parse(lines(span('r', { end: 10 }), span('c', { parent: 'r', start: 5, end: 12 }))), /runs outside its parent/);
  assert.throws(() => A.parse(lines(span('a'), 'text')), /Line 2: a span must be a JSON object/);
  assert.throws(() => A.parse(JSON.stringify([span('a')])), /JSON array of spans is not a supported format/);
  assert.throws(() => A.parse('{"hello": 1}'), /neither OTLP JSON/);
});

test('span JSON Lines with CRLF, a BOM, blank lines and unicode names parses the same', async () => {
  const A = await agent();
  const text = '﻿' + lines(span('r', { end: 100 }), span('m', { parent: 'r', name: '模型 → réponse 🙂', op: 'chat', tokens: 5 })).replace(/\n/g, '\r\n\r\n') + '\r\n';
  const run = A.parse(text);
  assert.equal(run.source.tokens, 5);
  assert.match(run.events.find((event) => event.type === 'model').trace, /模型 → réponse 🙂/);
});

test('OTLP keeps nanosecond offsets, sorts out-of-order spans and keeps the clock monotonic for parallel spans', async () => {
  const A = await agent();
  const run = A.parse(otlp([
    ospan('c', 0.0015, 50, { parentSpanId: 'r', attributes: [op('execute_tool'), { key: 'gen_ai.tool.name', value: { stringValue: 'b' } }] }),
    ospan('r', 0, 100, { attributes: [op('invoke_agent')] }),
    ospan('a', 0.001, 80, { parentSpanId: 'r', attributes: [op('execute_tool'), { key: 'gen_ai.tool.name', value: { stringValue: 'a' } }] }),
  ]));
  assert.equal(types(run), 'intake execute observe execute observe bypass exit');
  const clocks = run.events.map((event) => event.clock);
  assert.deepEqual(clocks, [0, 80, 80, 80, 80, 80, 80]);
  assert.equal(run.events[1].cost, 80);
  assert.equal(run.source.wallMs, 100);
});

test('OTLP warns about orphans, open spans, skew, precision and extra traces instead of failing', async () => {
  const A = await agent();
  const doc = { resourceSpans: [{ scopeSpans: [{ spans: [
    ospan('r', 0, 100),
    ospan('o', 10, 20, { parentSpanId: 'gone' }),
    ospan('n', 30, null, { parentSpanId: 'r' }),
    ospan('k', 90, 140, { parentSpanId: 'r' }),
    { traceId: 'aa', spanId: 'p', parentSpanId: 'r', name: 'p', startTimeUnixNano: 1781596800000000000, endTimeUnixNano: 1781596800010000000 },
    { ...ospan('x', 0, 5), traceId: 'bb' },
    { traceId: 'aa', name: 'no id', startTimeUnixNano: '1' },
  ] }] }] };
  const run = A.parse(JSON.stringify(doc));
  const text = run.warnings.join(' | ');
  assert.match(text, /1 span had no spanId or start time/);
  assert.match(text, /lost precision/);
  assert.match(text, /2 traces\. Replaying trace aa with 5 spans/);
  assert.match(text, /1 span had no end time/);
  assert.match(text, /1 span name a parent that is not in the trace/);
  assert.match(text, /1 span run outside their parent/);
  assert.equal(run.source.spans, 5);
});

test('OTLP rejects parent loops, duplicate span ids and files with no usable span', async () => {
  const A = await agent();
  assert.throws(() => A.parse(otlp([ospan('a', 0, 1, { parentSpanId: 'b' }), ospan('b', 0, 1, { parentSpanId: 'a' })])), /loop/);
  assert.throws(() => A.parse(otlp([ospan('a', 0, 1), ospan('a', 0, 1)])), /appears twice/);
  assert.throws(() => A.parse(otlp([{ spanId: 'a' }])), /no spans with a spanId and a start time/);
  assert.throws(() => A.parse('{"resourceSpans": []}'), /no spans/);
});

test('OTLP status codes, error.type and exception events decide the error and the station', async () => {
  const A = await agent();
  const run = A.parse(otlp([
    ospan('r', 0, 100, { attributes: [op('invoke_agent')] }),
    ospan('t1', 1, 10, { parentSpanId: 'r', status: { code: 'STATUS_CODE_ERROR' }, attributes: [op('execute_tool'), { key: 'error.type', value: { stringValue: 'timeout' } }] }),
    ospan('t2', 11, 20, { parentSpanId: 'r', status: { code: 2 }, attributes: [op('execute_tool')], events: [{ name: 'exception', attributes: [{ key: 'exception.message', value: { stringValue: 'boom' } }] }] }),
    ospan('e', 21, 30, { parentSpanId: 'r', status: { code: 1 }, attributes: [op('embeddings'), ...usage(7, 0)] }),
    ospan('u', 31, 40, { parentSpanId: 'r', status: { code: 0 } }),
  ]));
  assert.equal(types(run), 'intake timeout observe tool-error observe retrieve span bypass exit');
  assert.match(run.events.find((event) => event.type === 'tool-error').trace, /error: boom/);
  assert.equal(run.source.errors, 2);
  assert.equal(run.source.tokens, 7);
  assert.equal(run.outcome.status, 'unchecked');
});

test('usage on a parent span that repeats its children is not counted twice', async () => {
  const A = await agent();
  const run = A.parse(otlp([
    ospan('r', 0, 100, { attributes: [op('invoke_agent'), ...usage(300, 30)] }),
    ospan('m1', 1, 40, { parentSpanId: 'r', attributes: [op('chat'), ...usage(100, 10)] }),
    ospan('m2', 41, 90, { parentSpanId: 'r', attributes: [op('chat'), ...usage(200, 20)] }),
  ]));
  assert.equal(run.source.tokens, 330);
  assert.match(run.warnings.join(' '), /1 parent span carried token usage/);
  const alone = A.parse(otlp([ospan('r', 0, 100, { attributes: [op('invoke_agent'), ...usage(300, 30)] })]));
  assert.equal(alone.source.tokens, 330);
});

test('OTLP attribute values of every kind parse and never reach the object prototype', async () => {
  const A = await agent();
  const attrs = A.attributesOf([
    { key: '__proto__', value: { kvlistValue: { values: [{ key: 'polluted', value: { boolValue: true } }] } } },
    { key: 'constructor', value: { stringValue: 'x' } },
    { key: 'list', value: { arrayValue: { values: [{ intValue: '3' }, { doubleValue: 1.5 }, { stringValue: 's' }] } } },
    { key: 'bytes', value: { bytesValue: 'AAE=' } },
    { key: 'bad', value: 'not an AnyValue' },
  ]);
  assert.equal(({}).polluted, undefined);
  assert.equal(attrs.get('__proto__').get('polluted'), true);
  assert.deepEqual(attrs.get('list'), [3, 1.5, 's']);
  assert.equal(attrs.get('bytes'), 'AAE=');
  assert.equal(attrs.get('bad'), undefined);
  const run = A.parse(otlp([ospan('a', 0, 1, { name: '__proto__', attributes: [{ key: '__proto__', value: { stringValue: 'x' } }] })]));
  assert.equal(run.source.request, '__proto__');
  assert.equal(({}).x, undefined);
});

test('OTLP from a collector file export, one request per line, replays like one document', async () => {
  const A = await agent();
  const text = [otlp([ospan('r', 0, 100, { attributes: [op('invoke_agent')] })]), otlp([ospan('m', 1, 50, { parentSpanId: 'r', attributes: [op('chat'), ...usage(1, 2)] })])].join('\n');
  const run = A.parse(text);
  assert.equal(types(run), 'intake model bypass exit');
  assert.equal(run.source.tokens, 3);
});

test('a large trace stays within the replay cap and parses quickly, and long names stay short', async () => {
  const A = await agent();
  const C = await core();
  const rows = [span('r', { end: 1e6 })];
  for (let i = 0; i < 20000; i++) rows.push(span(`s${i}`, { parent: 'r', start: i, end: i + 1, op: 'chat', tokens: 1, name: `step ${i}` }));
  let started = Date.now();
  const run = A.parse(lines(...rows));
  assert.ok(Date.now() - started < 3000, `took ${Date.now() - started} ms`);
  assert.equal(run.source.spans, 20001);
  assert.equal(run.source.tokens, 20000);
  assert.equal(run.events.filter((event) => event.type === 'model').length, A.REPLAY);
  assert.match(run.warnings.join(' '), /replays the first 60/);
  assert.ok(run.events.every((event) => event.context.length <= A.SLOTS));
  const tiny = Array.from({ length: C.LIMITS.records + 1 }, () => '{}').join('\n');
  assert.throws(() => A.parse(tiny), /More than 50,000 records/);
  started = Date.now();
  const long = A.parse(lines(span('a', { name: 'tool' + ' '.repeat(1_000_000) + 'x', op: 'execute_tool' })));
  assert.ok(Date.now() - started < 1500, `took ${Date.now() - started} ms`);
  assert.ok(long.events.every((event) => event.trace.length < 400));
});

test('the GPU sample replays the last benchmark record with the measured numbers', async () => {
  const G = await gpu();
  const result = G.parse(read('scripts', 'gpu-machine', 'samples', 'sglang-bench-l4.jsonl'));
  const run = result.run;
  assert.deepEqual([run.pool, run.chunk, run.users, run.input, run.output, run.ttft, run.tpot, run.tokS], [22939, 4096, 64, 512, 128, 29557.66, 128.42, 174.08]);
  assert.match(result.warnings[0], /2 benchmark records/);
  const sim = G.simulateRun(run, 'l4', 288, 300);
  assert.equal(types(sim), 'arrive tokenize queue admit send prefill first decode decode decode decode-rest detok exit');
  assert.deepEqual([sim.admission.fits, sim.admission.running, sim.admission.queued], [35, 35, 29]);
  assert.equal(sim.outcome.status, 'queued');
  assert.equal(sim.serve.weightReadShare, null);
  assert.deepEqual([sim.memory.weightCells, sim.memory.kvCells], [0, 288]);
});

test('the GPU reader matches the captured record it was trimmed from', async () => {
  const G = await gpu();
  const raw = read('manuals', 'sglang-101', 'capture', 'gpu', 'out-l4', 'bench-random-c8.jsonl');
  const first = raw.trim().split('\n').filter((line) => line.includes('"version": "1.0.0"')).pop();
  const run = G.parse(first).run;
  const record = JSON.parse(first.replace(/Infinity/g, 'null'));
  assert.equal(run.users, record.max_concurrency);
  assert.equal(run.pool, record.server_info.max_total_num_tokens);
  assert.equal(run.ttft, Math.round(record.median_ttft_ms * 100) / 100);
  const sim = G.simulateRun(run, 'gb10', 384, 273);
  assert.equal(sim.outcome.status, 'served');
  assert.ok(sim.events.every((event, i) => event.index === i && typeof event.trace === 'string'));
});

test('the GPU reader explains what is missing and refuses traces', async () => {
  const G = await gpu();
  const good = JSON.parse(read('scripts', 'gpu-machine', 'samples', 'sglang-bench-l4.jsonl').split('\n')[0].replace('Infinity', 'null'));
  const without = (key) => { const copy = structuredClone(good); delete copy[key]; return JSON.stringify(copy); };
  assert.throws(() => G.parse(without('median_ttft_ms')), /has no median_ttft_ms/);
  assert.throws(() => G.parse(without('server_info')), /no server_info/);
  assert.throws(() => G.parse(JSON.stringify({ ...good, server_info: {} })), /max_total_num_tokens/);
  assert.throws(() => G.parse(JSON.stringify({ ...good, completed: 0 })), /no request finished/);
  assert.throws(() => G.parse(read('scripts', 'agent-machine', 'samples', 'agent-otlp.json')), /OpenTelemetry trace/);
  assert.throws(() => G.parse('[]'), /empty list/);
  const rate = G.parse(JSON.stringify({ ...good, max_concurrency: null, concurrency: 5.6 }));
  assert.equal(rate.run.users, 6);
  assert.match(rate.warnings.join(' '), /measured average concurrency, 6/);
  const small = G.parse(JSON.stringify({ ...good, server_info: { ...good.server_info, max_total_num_tokens: 512 } }));
  assert.match(small.warnings.join(' '), /more than the 512-token pool/);
  const huge = G.simulateRun(small.run, 'l4', 288, 300);
  assert.equal(types(huge), 'arrive tokenize admit send prefill first decode decode decode decode-rest detok exit');
  assert.match(huge.events.find((event) => event.type === 'admit').trace, /does not estimate how many ran at once/);
  assert.equal(huge.outcome.status, 'served');
  assert.match(huge.outcome.text, /^The average request is larger than the pool/);
  const short = G.simulateRun({ ...G.parse(JSON.stringify(good)).run, output: 1 }, 'l4', 288, 300);
  assert.equal(types(short), 'arrive tokenize admit send prefill first detok exit');
});

function fakeDocument() {
  const created = [];
  class Node {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.attributes = {};
      this.dataset = {};
      this.listeners = {};
      this._text = '';
      this.hidden = false;
      created.push(this);
    }
    set innerHTML(value) {
      throw new Error(`innerHTML was set to ${value}`);
    }
    set textContent(value) {
      this._text = String(value);
      this.children = [];
    }
    get textContent() {
      return this._text + this.children.map((child) => (typeof child === 'string' ? child : child.textContent)).join('');
    }
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    }
    append(...nodes) {
      this.children.push(...nodes);
    }
    replaceChildren(...nodes) {
      this._text = '';
      this.children = nodes;
    }
    addEventListener(type, fn) {
      this.listeners[type] = fn;
    }
  }
  return { created, document: { createElement: (tag) => new Node(tag) }, Node };
}

test('imported text reaches the page as text nodes only, never as markup', async () => {
  const { created, document, Node } = fakeDocument();
  const context = vm.createContext({ document });
  vm.runInContext(read('scripts', 'machine-import', 'ui.js'), context);
  const evil = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
  const box = new Node('div');
  context.renderImportBanner(box, { heading: evil, exitLabel: 'Back', onExit() {}, facts: [[evil, evil]], warnings: [evil], note: evil });
  const list = new Node('ul');
  context.renderTraceList(list, [{ type: evil, trace: evil }], (item) => [['n', item.type], ['d', item.trace, evil]]);
  assert.ok(box.textContent.includes(evil) && list.textContent.includes(evil));
  assert.ok(created.every((node) => !['img', 'script'].includes(node.tagName)));
  assert.ok(Object.values(list.children[0].attributes).includes(evil));
  for (const file of [['scripts', 'machine-import', 'ui.js'], ['scripts', 'machine-import', 'core.mjs'], ['scripts', 'agent-machine', 'import.mjs'], ['scripts', 'gpu-machine', 'import.mjs']]) {
    assert.doesNotMatch(read(...file), /innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(|new Function|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, file.join('/'));
  }
});

test('the worker bundle parses in isolation and reports reader errors as messages', async () => {
  const { importBundle } = await import(path.join(root, 'scripts', 'machine-import', 'bundle.mjs'));
  for (const [adapter, sample] of [[['scripts', 'agent-machine', 'import.mjs'], ['scripts', 'agent-machine', 'samples', 'agent-otlp.json']], [['scripts', 'gpu-machine', 'import.mjs'], ['scripts', 'gpu-machine', 'samples', 'sglang-bench-l4.jsonl']]]) {
    const bundle = importBundle(path.join(root, ...adapter));
    const source = JSON.parse(/const MI_WORKER = (".*");\n/.exec(bundle.script)[1]);
    const posted = [];
    const self = { postMessage: (value) => posted.push(value) };
    vm.runInContext(source, vm.createContext({ self, TextEncoder }));
    self.onmessage({ data: read(...sample) });
    self.onmessage({ data: '{"broken": ' });
    assert.equal(posted[0].ok, true, adapter.join('/'));
    assert.equal(JSON.stringify(JSON.parse(JSON.stringify(posted[0].value))), JSON.stringify(posted[0].value));
    assert.equal(JSON.stringify(posted[1]), JSON.stringify({ ok: false, message: 'The input is not valid JSON.' }));
  }
});

test('both machine pages ship the import button, the samples and the worker, built from source', () => {
  for (const [page, hook] of [['inside-an-ai-agent.html', 'data-am-import'], ['inside-an-llm-serving-gpu.html', 'data-gm-import']]) {
    const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
    assert.ok(html.includes(hook), page);
    assert.ok(html.includes('const MI_WORKER = '), page);
    assert.ok(html.includes('const MI_SAMPLES = '), page);
    assert.ok(html.includes('.mi-dialog'), page);
  }
});

test('a verify span past the replay cap still decides the outcome', async () => {
  const A = await agent();
  const rows = [span('r', { end: 1000 })];
  for (let i = 0; i < A.REPLAY; i++) rows.push(span(`m${i}`, { parent: 'r', start: i, end: i + 1, op: 'chat' }));
  rows.push(span('v', { parent: 'r', start: 900, end: 910, op: 'verify' }));
  const run = A.parse(lines(...rows));
  assert.equal(run.outcome.status, 'verified');
  assert.match(run.events.find((event) => event.type === 'bypass').trace, /come after the replayed spans/);
  assert.equal(run.config.verification, true);
});

test('overlapping calls to the same tool are separate calls, not retries', async () => {
  const A = await agent();
  const run = A.parse(lines(
    span('r', { end: 100 }),
    span('a', { parent: 'r', name: 'search', start: 10, end: 30, status: 'error', op: 'execute_tool' }),
    span('b', { parent: 'r', name: 'search', start: 15, end: 40, op: 'execute_tool' }),
  ));
  assert.equal(types(run), 'intake tool-error observe execute observe bypass exit');
  assert.deepEqual([run.totals.calls, run.totals.attempts], [2, 2]);
  const retry = A.parse(lines(
    span('r', { end: 100 }),
    span('a', { parent: 'r', name: 'search', start: 10, end: 30, status: 'error', op: 'execute_tool' }),
    span('b', { parent: 'r', name: 'search', start: 35, end: 40, op: 'execute_tool' }),
  ));
  assert.equal(types(retry), 'intake tool-error backoff execute observe bypass exit');
  assert.deepEqual([retry.totals.calls, retry.totals.attempts], [1, 2]);
});

test('a model call nested in a model call keeps its own usage', async () => {
  const A = await agent();
  const run = A.parse(otlp([
    ospan('m1', 0, 100, { attributes: [op('chat'), ...usage(60, 40)] }),
    ospan('m2', 10, 50, { parentSpanId: 'm1', attributes: [op('chat'), ...usage(150, 50)] }),
  ]));
  assert.equal(run.source.tokens, 300);
  assert.deepEqual(run.warnings, []);
});

test('a failed nested agent span shows on the trace list', async () => {
  const A = await agent();
  const run = A.parse(otlp([
    ospan('r', 0, 100, { attributes: [op('invoke_agent')] }),
    ospan('s', 10, 40, { parentSpanId: 'r', name: 'invoke_agent helper', status: { code: 2, message: 'helper crashed' }, attributes: [op('invoke_agent')] }),
    ospan('w', 50, 90, { parentSpanId: 'r', name: 'invoke_workflow sub', status: { code: 2 }, attributes: [op('invoke_workflow')] }),
    ospan('c', 55, 60, { parentSpanId: 'w', attributes: [op('chat')] }),
  ]));
  const spans = run.events.filter((event) => event.type === 'span').map((event) => event.trace);
  assert.equal(spans.length, 2);
  assert.match(spans[0], /invoke_agent helper .* error: helper crashed/);
  assert.match(spans[1], /invoke_workflow sub/);
  assert.equal(run.source.replayed, 4);
});

test('wall time counts only the time top-level spans cover, as the trace debugger does', async () => {
  const A = await agent();
  assert.equal(A.parse(lines(span('a', { start: 0, end: 10 }), span('b', { start: 100, end: 110 }))).source.wallMs, 20);
  assert.equal(A.parse(otlp([ospan('a', 0, 10), ospan('b', 100, 110)])).source.wallMs, 20);
});
