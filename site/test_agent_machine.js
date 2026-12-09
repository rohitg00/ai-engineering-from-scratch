const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { lessonCleanPath } = require('../lib/hub-routes');

const root = path.resolve(__dirname, '..');
const page = path.join(__dirname, 'inside-an-ai-agent.html');
const load = () => import(path.join(root, 'scripts', 'agent-machine', 'model.mjs'));
const loadTraceModule = () => import(path.join(root, 'scripts', 'agent-machine', 'trace.mjs'));
const types = (run) => run.events.map((event) => event.type).join(' ');

test('a healthy run retrieves both invoices, calls the calculator once and verifies 25.0%', async () => {
  const M = await load();
  const run = M.simulate();
  assert.equal(types(run), 'intake memory retrieve model schema permit execute observe model verify exit');
  assert.deepEqual(run.events[2].docs, ['inv-2026-04', 'inv-2026-05']);
  const execute = run.events.find((event) => event.type === 'execute');
  assert.deepEqual(execute.result, { diff: 3100, pct: 25 });
  assert.equal(run.outcome.status, 'verified');
  assert.equal(run.outcome.correct, true);
  assert.match(run.outcome.text, /\$3,100/);
  assert.match(run.outcome.text, /25\.0%/);
  assert.deepEqual(run.totals, { steps: 11, turns: 2, calls: 1, attempts: 1, laps: 1, clock: run.events.at(-1).clock });
});

test('the calculator and the verifier use real arithmetic', async () => {
  const M = await load();
  assert.deepEqual(M.calculate({ from: 12400, to: 15500 }), { diff: 3100, pct: 25 });
  assert.deepEqual(M.calculate({ from: 15500, to: 12400 }), { diff: -3100, pct: -20 });
  const context = [{ kind: 'doc', id: 'inv-2026-04', month: 'april', total: 12400 }, { kind: 'doc', id: 'inv-2026-05', month: 'may', total: 15500 }];
  const answer = (pct) => ({ claims: [{ type: 'money', value: 3100 }, { type: 'pct', value: pct }], cites: ['inv-2026-04', 'inv-2026-05'] });
  assert.equal(M.check(answer(25), context).ok, true);
  const wrong = M.check(answer(20), context);
  assert.equal(wrong.ok, false);
  assert.equal(wrong.code, 'wrong-base');
  assert.equal(M.check({ claims: [{ type: 'pct', value: 15 }], cites: [] }, []).code, 'unsupported');
  assert.equal(M.check({ claims: [], cites: [] }, []).ok, true);
});

test('retrieval only returns the invoices the request names', async () => {
  const M = await load();
  assert.deepEqual(M.retrieve(M.REQUEST.text).map((doc) => doc.id), ['inv-2026-04', 'inv-2026-05']);
  assert.deepEqual(M.retrieve('travel policy'), []);
});

test('without retrieval the guess is rejected and the run declines honestly', async () => {
  const M = await load();
  const run = M.simulate({ retrieval: false });
  assert.equal(types(run), 'intake memory retrieve-off model verify observe model verify exit');
  assert.equal(run.events[4].verdict.code, 'unsupported');
  assert.equal(run.outcome.status, 'declined');
  assert.equal(run.outcome.proposal.claims.length, 0);
});

test('without retrieval or verification the unsupported guess leaves unchecked', async () => {
  const M = await load();
  const run = M.simulate({ retrieval: false, verification: false });
  assert.equal(types(run), 'intake memory retrieve-off model bypass exit');
  assert.equal(run.outcome.status, 'unchecked');
  assert.equal(run.outcome.correct, false);
});

test('a denied tool makes the model do the arithmetic, and the verifier catches the wrong base', async () => {
  const M = await load();
  const run = M.simulate({ tools: false });
  assert.equal(types(run), 'intake memory retrieve model schema permit observe model verify observe model verify exit');
  assert.equal(run.events.find((event) => event.type === 'permit').ok, false);
  const rejected = run.events.find((event) => event.type === 'verify' && !event.verdict.ok);
  assert.equal(rejected.verdict.code, 'wrong-base');
  assert.equal(run.outcome.status, 'verified');
  assert.equal(run.outcome.correct, true);
});

test('verification off is unchecked, not automatically wrong', async () => {
  const M = await load();
  const right = M.simulate({ verification: false });
  assert.equal(right.outcome.status, 'unchecked');
  assert.equal(right.outcome.correct, true);
  const wrong = M.simulate({ verification: false, fault: 'timeout-always' });
  assert.equal(wrong.outcome.status, 'unchecked');
  assert.equal(wrong.outcome.correct, false);
  assert.match(wrong.outcome.text, /20\.0%/);
});

test('timeouts retry with bounded backoff', async () => {
  const M = await load();
  const once = M.simulate({ fault: 'timeout-once' });
  assert.equal(types(once), 'intake memory retrieve model schema permit timeout backoff execute observe model verify exit');
  assert.equal(once.totals.attempts, 2);
  const always = M.simulate({ fault: 'timeout-always' });
  assert.equal(always.events.filter((event) => event.type === 'timeout').length, M.LIMITS.attempts);
  assert.equal(always.events.filter((event) => event.type === 'backoff').length, M.LIMITS.attempts - 1);
  assert.deepEqual(always.events.filter((event) => event.type === 'backoff').map((event) => event.cost), M.LIMITS.backoff);
  assert.equal(always.outcome.status, 'verified');
});

test('a malformed call fails the schema check, then a typed call passes', async () => {
  const M = await load();
  const run = M.simulate({ fault: 'malformed' });
  const checks = run.events.filter((event) => event.type === 'schema');
  assert.deepEqual(checks.map((event) => event.ok), [false, true]);
  assert.match(checks[0].errors[0], /from must be a number/);
  assert.equal(run.totals.calls, 2);
  assert.equal(run.outcome.status, 'verified');
});

test('every switch combination ends inside the turn limit with a status and a trace', async () => {
  const M = await load();
  for (const retrieval of [true, false]) {
    for (const tools of [true, false]) {
      for (const verification of [true, false]) {
        for (const fault of M.FAULTS) {
          const run = M.simulate({ retrieval, tools, verification, fault });
          assert.ok(['verified', 'declined', 'unchecked', 'failed'].includes(run.outcome.status));
          assert.ok(run.totals.turns <= M.LIMITS.turns);
          assert.equal(run.events.at(-1).type, 'exit');
          assert.ok(run.events.every((event, index) => event.index === index && typeof event.trace === 'string'));
          assert.ok(run.events.every((event, index) => index === 0 || event.clock >= run.events[index - 1].clock));
          assert.ok(run.events.every((event) => event.context.length <= M.LIMITS.slots));
          assert.deepEqual(M.simulate({ retrieval, tools, verification, fault }), run);
        }
      }
    }
  }
});

test('the share URL round-trips every setting', async () => {
  const M = await load();
  assert.equal(M.encode(M.DEFAULTS), '');
  const config = { retrieval: false, tools: false, verification: false, fault: 'timeout-once' };
  assert.deepEqual(M.decode('?' + M.encode(config)), config);
  assert.deepEqual(M.decode('?fault=nonsense'), M.DEFAULTS);
});

test('the published page is the output of the build script', () => {
  const before = fs.readFileSync(page, 'utf8');
  execFileSync(process.execPath, [path.join(root, 'scripts', 'agent-machine', 'build.mjs')], { stdio: 'pipe' });
  assert.equal(fs.readFileSync(page, 'utf8'), before);
});

test('the page carries every control, readout and social tag', () => {
  const html = fs.readFileSync(page, 'utf8');
  for (const hook of ['data-am-run', 'data-am-step', 'data-am-break', 'data-am-repair', 'data-am-explode', 'data-am-reset', 'data-am-load-trace', 'id="am-trace-dialog"', 'closedby="any"', 'data-am-trace-input', 'data-am-dropzone', 'data-am-trace-banner', 'data-am-clock-label', 'id="am-retrieval"', 'id="am-tools"', 'id="am-verify"', 'id="am-fault"', 'data-am-speed', 'data-am-stage-name', 'data-am-evidence', 'data-am-calls', 'data-am-verdict', 'data-am-steps', 'data-am-clock', 'data-am-trace']) {
    assert.ok(html.includes(hook), hook);
  }
  assert.match(html, /This is a simulation\./);
  assert.ok(!html.includes('GifWriter') && !html.includes('data-am-export=') && !html.includes('MediaRecorder'), 'export tools stay out of the public page');
  assert.match(html, /<meta property="og:image" content="https:\/\/aiengineeringfromscratch\.com\/og\/page\/inside-an-ai-agent\.png">/);
  assert.match(html, /role="img" aria-label="A card-processing machine/);
  assert.ok(fs.existsSync(path.join(__dirname, 'anatomy', 'inside-an-ai-agent-og.png')));
  assert.ok(fs.existsSync(path.join(__dirname, 'anatomy', 'inside-an-ai-agent-poster.png')));
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert.match(homepage, /href="inside-an-ai-agent\.html"/);
});

test('every lesson the inspector links to exists', async () => {
  const { INFO } = await import(path.join(root, 'scripts', 'agent-machine', 'content.mjs'));
  for (const [part, info] of Object.entries(INFO)) {
    const lesson = info.lesson.path;
    assert.ok(fs.existsSync(path.join(root, lesson, 'docs', 'en.md')), `${part}: ${lesson}`);
    assert.match(info.lesson.href, /^\/learn\/[a-z0-9-]+\/[a-z0-9-]+$/, part);
    assert.equal(info.lesson.href, lessonCleanPath(lesson), part);
  }
});

test('trace importer parses agent-trace-debugger JSONL samples with exact wall time and tokens', async () => {
  const T = await loadTraceModule();
  const sampleDir = path.join(root, 'projects', 'agent-trace-debugger', 'solution', 'samples');
  const regRaw = fs.readFileSync(path.join(sampleDir, 'trace.jsonl'), 'utf8');
  const reg = T.compileTrace(regRaw, { filename: 'trace.jsonl' });
  assert.equal(reg.source.format, 'jsonl');
  assert.equal(reg.source.wallTime, 100);
  assert.equal(reg.source.totalTokens, 340);
  assert.equal(reg.source.errorCount, 1);
  assert.equal(reg.source.errorTokens, 300);
  assert.equal(reg.outcome.status, 'failed');
  assert.equal(reg.events[0].type, 'intake');
  assert.equal(reg.events.at(-1).type, 'exit');
  assert.ok(reg.events.some((ev) => ev.type === 'retrieve'));
  assert.ok(reg.events.some((ev) => ev.type === 'model'));
  assert.ok(reg.events.every((ev) => ev.context.length <= T.TRACE_LIMITS.slots));

  const beforeRaw = fs.readFileSync(path.join(sampleDir, 'before.jsonl'), 'utf8');
  const before = T.compileTrace(beforeRaw, { filename: 'before.jsonl' });
  assert.equal(before.source.wallTime, 100);
  assert.equal(before.source.totalTokens, 140);
  assert.equal(before.source.errorCount, 0);
  assert.equal(before.outcome.status, 'unchecked');
  assert.ok(before.events.some((ev) => ev.type === 'bypass'));
});

test('trace importer parses OTLP JSON sample with nanosecond timing and gen_ai token attributes', async () => {
  const T = await loadTraceModule();
  const otlpPath = path.join(root, 'projects', 'agent-trace-debugger', 'solution', 'samples', 'otlp.json');
  const run = T.compileTrace(fs.readFileSync(otlpPath, 'utf8'), { filename: 'otlp.json' });
  assert.equal(run.source.format, 'otlp');
  assert.equal(run.source.wallTime, 15);
  assert.equal(run.source.totalTokens, 60);
  assert.equal(run.source.errorCount, 1);
  assert.equal(run.source.errorTokens, 60);
  assert.equal(run.outcome.status, 'failed');
  assert.equal(run.events.at(-1).type, 'exit');
});

test('built-in trace samples compile cleanly and exercise retries, denials, and verification', async () => {
  const T = await loadTraceModule();
  assert.ok(T.TRACE_SAMPLES.length >= 3);
  for (const sample of T.TRACE_SAMPLES) {
    const run = T.compileTrace(sample.content, { filename: sample.id });
    assert.ok(['verified', 'unchecked', 'failed'].includes(run.outcome.status), sample.id);
    assert.equal(run.events[0].type, 'intake', sample.id);
    assert.equal(run.events.at(-1).type, 'exit', sample.id);
    assert.ok(run.events.every((ev, index) => ev.index === index && typeof ev.trace === 'string'), sample.id);
    assert.ok(run.events.every((ev, index) => index === 0 || ev.clock >= run.events[index - 1].clock), sample.id);
    assert.ok(run.events.every((ev) => ev.context.length <= T.TRACE_LIMITS.slots), sample.id);
  }
  const retryRun = T.compileTrace(T.TRACE_SAMPLES[1].content);
  assert.equal(retryRun.outcome.status, 'verified');
  assert.ok(retryRun.events.some((ev) => ev.type === 'timeout'));
  assert.ok(retryRun.events.some((ev) => ev.type === 'backoff'));
  assert.ok(retryRun.events.some((ev) => ev.type === 'execute'));
  assert.ok(retryRun.events.some((ev) => ev.type === 'verify' && ev.verdict.ok));
  const otlpRun = T.compileTrace(T.TRACE_SAMPLES[2].content);
  assert.ok(otlpRun.events.some((ev) => ev.type === 'permit' && ev.ok === false));
});

test('trace importer enforces context rack bounds and rejects invalid input cleanly', async () => {
  const T = await loadTraceModule();
  const manySpans = Array.from({ length: 14 }, (_, i) =>
    JSON.stringify({ id: `t-${i}`, name: `Tool fetch_${i}`, start: i * 10, end: i * 10 + 8, status: 'ok', tokens: 5 }),
  ).join('\n');
  const run = T.compileTrace(manySpans);
  assert.ok(run.events.every((ev) => ev.context.length <= T.TRACE_LIMITS.slots));
  assert.equal(run.source.totalTokens, 70);

  assert.throws(() => T.compileTrace('   '), /empty/i);
  assert.throws(() => T.compileTrace('{"id":"a"}\nnot-json'), /Invalid JSON on line 2/);
  assert.throws(
    () => T.compileTrace('{"id":"a","parent":"b","name":"x","start":0,"end":10,"status":"ok","tokens":0}\n{"id":"b","parent":"a","name":"y","start":0,"end":10,"status":"ok","tokens":0}'),
    /cycle/i,
  );
  assert.throws(() => T.compileTrace('{"id":"a","name":"x","start":20,"end":10,"status":"ok","tokens":0}'), /end before start/i);
  assert.throws(() => T.compileTrace('{"id":"a","name":"x","start":0,"end":10,"status":"ok","tokens":-5}'), /negative/i);
});

test('trace importer preserves status reasons, explicit operation kinds, and failed wrappers', async () => {
  const T = await loadTraceModule();

  const deniedRun = T.compileTrace(JSON.stringify({ id: 't1', name: 'Tool sql.query', start: 0, end: 25, status: 'denied', tokens: 0 }));
  assert.ok(deniedRun.events.some((ev) => ev.type === 'permit' && ev.ok === false));
  assert.ok(!deniedRun.events.some((ev) => ev.type === 'timeout'));

  const schemaRun = T.compileTrace(JSON.stringify({ id: 't1', name: 'Tool sql.query', start: 0, end: 25, status: 'schema_error', tokens: 0 }));
  assert.ok(schemaRun.events.some((ev) => ev.type === 'schema' && ev.ok === false));
  assert.ok(!schemaRun.events.some((ev) => ev.type === 'timeout'));

  const otlpChatNamedSearch = JSON.stringify({
    resourceSpans: [{
      scopeSpans: [{
        spans: [{
          traceId: 't1',
          spanId: 's1',
          name: 'Search docs',
          startTimeUnixNano: '1780000000000000000',
          endTimeUnixNano: '1780000000040000000',
          status: { code: 1 },
          attributes: [
            { key: 'gen_ai.operation.name', value: { stringValue: 'chat' } },
            { key: 'gen_ai.usage.input_tokens', value: { intValue: '10' } },
          ],
        }],
      }],
    }],
  });
  const chatRun = T.compileTrace(otlpChatNamedSearch);
  assert.equal(chatRun.totals.turns, 1);
  assert.ok(chatRun.events.some((ev) => ev.type === 'model'));
  assert.ok(!chatRun.events.some((ev) => ev.type === 'retrieve'));

  const failedWrapperRun = T.compileTrace([
    '{"id":"root","name":"Agent run","start":0,"end":100,"status":"error","tokens":0}',
    '{"id":"m1","parent":"root","name":"Model draft","start":10,"end":80,"status":"ok","tokens":120}',
  ].join('\n'));
  assert.equal(failedWrapperRun.outcome.status, 'failed');
  assert.equal(failedWrapperRun.outcome.proposal, null);
});

test('trace importer handles retry denials, overlapping tool spans, empty tool keys, and stale verdicts', async () => {
  const T = await loadTraceModule();

  const retryDenied = T.compileTrace([
    '{"id":"t1","name":"Tool sql.query (timeout)","start":0,"end":50,"status":"error","tokens":0}',
    '{"id":"t2","name":"Tool sql.query","start":60,"end":90,"status":"error","errorMessage":"permission denied","tokens":0}',
  ].join('\n'));
  assert.ok(retryDenied.events.some((ev) => ev.type === 'backoff'));
  assert.ok(retryDenied.events.some((ev) => ev.type === 'permit' && ev.ok === false));
  assert.equal(retryDenied.events.filter((ev) => ev.type === 'timeout').length, 1);

  const retrySchema = T.compileTrace([
    '{"id":"t1","name":"Tool sql.query (timeout)","start":0,"end":50,"status":"error","tokens":0}',
    '{"id":"t2","name":"Tool sql.query","start":60,"end":90,"status":"schema_error","tokens":0}',
  ].join('\n'));
  assert.ok(retrySchema.events.some((ev) => ev.type === 'backoff'));
  assert.ok(retrySchema.events.some((ev) => ev.type === 'schema' && ev.ok === false));
  assert.equal(retrySchema.events.filter((ev) => ev.type === 'timeout').length, 1);

  const overlapping = T.compileTrace([
    '{"id":"t1","name":"Tool sql.query","start":10,"end":50,"status":"error","tokens":0}',
    '{"id":"t2","name":"Tool sql.query","start":20,"end":60,"status":"ok","tokens":0}',
  ].join('\n'));
  assert.equal(overlapping.totals.calls, 2);
  assert.ok(!overlapping.events.some((ev) => ev.type === 'backoff'));
  assert.equal(overlapping.events.filter((ev) => ev.type === 'schema').length, 2);
  assert.equal(overlapping.outcome.status, 'failed');

  const emptyKeys = T.compileTrace([
    '{"id":"t1","name":"timeout","start":0,"end":20,"status":"error","tokens":0}',
    '{"id":"t2","name":"timeout","start":30,"end":50,"status":"ok","tokens":0}',
  ].join('\n'));
  assert.equal(emptyKeys.totals.calls, 2);
  assert.ok(emptyKeys.events.some((ev) => ev.type === 'observe' && ev.observation === 'failed'));
  assert.equal(emptyKeys.outcome.status, 'failed');

  const staleVerdict = T.compileTrace([
    '{"id":"m1","name":"Model draft A","start":0,"end":40,"status":"ok","tokens":50,"output":"Answer A"}',
    '{"id":"v1","name":"Verify A","start":45,"end":55,"status":"ok","tokens":10}',
    '{"id":"m2","name":"Model draft B","start":60,"end":100,"status":"ok","tokens":60,"output":"Answer B"}',
  ].join('\n'));
  assert.equal(staleVerdict.outcome.status, 'unchecked');
  assert.equal(staleVerdict.outcome.text, 'Answer B');
  assert.ok(staleVerdict.events.some((ev) => ev.type === 'bypass'));

  const postVerifyTool = T.compileTrace([
    '{"id":"m1","name":"Model answer","start":0,"end":40,"status":"ok","tokens":50,"output":"Approved"}',
    '{"id":"v1","name":"Verify answer","start":45,"end":55,"status":"ok","tokens":10}',
    '{"id":"t1","name":"Tool sql.query","start":60,"end":80,"status":"ok","tokens":0,"output":"{\\"rows\\":[]}"}',
  ].join('\n'));
  assert.equal(postVerifyTool.outcome.status, 'verified');
  assert.equal(postVerifyTool.outcome.text, 'Approved');

  const resolvedThenNewDraft = T.compileTrace([
    '{"id":"m0","name":"Model draft 0","start":0,"end":20,"status":"error","tokens":30}',
    '{"id":"m1","name":"Model draft A","start":25,"end":50,"status":"ok","tokens":40,"output":"Draft A"}',
    '{"id":"v1","name":"Verify A","start":55,"end":65,"status":"ok","tokens":10}',
    '{"id":"m2","name":"Model draft B","start":70,"end":100,"status":"ok","tokens":45,"output":"Draft B"}',
  ].join('\n'));
  assert.equal(resolvedThenNewDraft.outcome.status, 'unchecked');
  assert.equal(resolvedThenNewDraft.outcome.text, 'Draft B');
  assert.ok(resolvedThenNewDraft.outcome.proposal);
  assert.ok(resolvedThenNewDraft.events.some((ev) => ev.type === 'bypass'));

  const errorAfterPass = T.compileTrace([
    '{"id":"m1","name":"Model draft A","start":0,"end":40,"status":"ok","tokens":40,"output":"Draft A"}',
    '{"id":"v1","name":"Verify A","start":45,"end":55,"status":"ok","tokens":10}',
    '{"id":"t1","name":"Tool sql.query","start":60,"end":80,"status":"error","tokens":0}',
    '{"id":"m2","name":"Model draft B","start":85,"end":110,"status":"ok","tokens":45,"output":"Draft B"}',
  ].join('\n'));
  assert.equal(errorAfterPass.outcome.status, 'failed');

  const failedWrapperAfterPass = T.compileTrace([
    '{"id":"root","name":"Agent run","start":0,"end":100,"status":"error","tokens":0}',
    '{"id":"m1","parent":"root","name":"Model draft A","start":10,"end":50,"status":"ok","tokens":40,"output":"Draft A"}',
    '{"id":"v1","parent":"root","name":"Verify A","start":55,"end":75,"status":"ok","tokens":10}',
  ].join('\n'));
  assert.equal(failedWrapperAfterPass.outcome.status, 'failed');
});

test('the published page updates [data-am-clock-label] between Replay cost and Simulated time', async () => {
  const T = await loadTraceModule();
  const html = fs.readFileSync(page, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const bundle = scripts.at(-1)[1];
  const nodes = new Map();
  const makeNode = () => {
    const node = {
      style: {},
      dataset: {},
      textContent: '',
      innerHTML: '',
      value: 'none',
      checked: true,
      hidden: false,
      open: false,
      returnValue: '',
      scrollTop: 0,
      scrollHeight: 0,
      classList: { toggle() {}, add() {}, remove() {} },
      addEventListener() {},
      setAttribute() {},
      removeAttribute() {},
      showModal() { this.open = true; },
      close(val = '') { this.open = false; this.returnValue = val; },
      querySelector(sel) { return getNode(`child:${sel}`); },
      querySelectorAll() { return []; },
      appendChild() {},
      closest() { return null; },
    };
    return node;
  };
  const getNode = (sel) => {
    if (!nodes.has(sel)) nodes.set(sel, makeNode());
    return nodes.get(sel);
  };
  const sandbox = {
    document: {
      querySelector: getNode,
      querySelectorAll: () => [],
      createDocumentFragment: () => ({ appendChild() {} }),
      documentElement: { hasAttribute: () => false },
      body: { dataset: {} },
    },
    matchMedia: () => ({ matches: false }),
    location: { pathname: '/inside-an-ai-agent.html', search: '', hash: '', href: 'http://localhost/inside-an-ai-agent.html' },
    history: { replaceState() {} },
    IntersectionObserver: class { observe() {} },
    HTMLDialogElement: function () {},
    URLSearchParams,
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    clearTimeout() {},
    navigator: { clipboard: { writeText: async () => {} } },
  };
  sandbox.window = sandbox;
  vm.runInNewContext(bundle, sandbox);

  const clockLabel = nodes.get('[data-am-clock-label]');
  assert.equal(clockLabel.textContent, 'Simulated time');

  sandbox.__agentMachine.loadTrace(T.TRACE_SAMPLES[0].content, { filename: 'trace.jsonl', autoplay: false });
  assert.equal(clockLabel.textContent, 'Replay cost');

  sandbox.__agentMachine.exitTrace({ autoplay: false });
  assert.equal(clockLabel.textContent, 'Simulated time');
});
