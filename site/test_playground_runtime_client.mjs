import assert from 'node:assert/strict';
import test from 'node:test';
import { createRuntime } from './playground/src/runtime/client.js';

function harness(options = {}) {
  const workers = [];
  const idles = [];
  const statuses = [];
  const runtime = createRuntime({
    workerUrl: 'worker.js',
    pyodideUrl: 'https://example.test/pyodide/',
    onStatus: event => statuses.push(event.state + ' ' + event.phase),
    createWorker: url => {
      const worker = {
        url,
        messages: [],
        terminated: false,
        onmessage: null,
        onerror: null,
        postMessage(message) {
          this.messages.push(message);
        },
        terminate() {
          this.terminated = true;
        },
        send(data) {
          this.onmessage({ data });
        },
        last(type) {
          return this.messages.filter(message => message.type === type).pop();
        },
      };
      workers.push(worker);
      return worker;
    },
    idle: callback => {
      idles.push(callback);
      return () => idles.splice(idles.indexOf(callback), 1);
    },
    spare: false,
    ...options,
  });
  return { runtime, workers, idles, statuses };
}

function ok(extra = {}) {
  return { status: 'ok', exitCode: 0, ms: 3, truncated: false, error: null, ...extra };
}

function boot(worker) {
  worker.send({ type: 'status', phase: 'ready', ms: 10 });
}

function start(worker) {
  const id = worker.last('run').id;
  worker.send({ type: 'status', phase: 'running', id });
  return id;
}

test('warm boots one worker and reports the runtime and ready phases', () => {
  const { runtime, workers, statuses } = harness();
  assert.equal(runtime.state, 'idle');
  runtime.warm();
  runtime.warm();
  assert.equal(workers.length, 1);
  assert.deepEqual(workers[0].messages, [{ type: 'boot', pyodideUrl: 'https://example.test/pyodide/', packages: [] }]);
  assert.equal(runtime.state, 'booting');
  workers[0].send({ type: 'status', phase: 'runtime' });
  boot(workers[0]);
  assert.equal(runtime.state, 'ready');
  assert.deepEqual(statuses, ['booting runtime', 'ready ready']);
});

test('run delivers output in order with carriage returns kept and resolves with the result', async () => {
  const { runtime, workers } = harness();
  const output = [];
  const pending = runtime.run({ lessonPath: 'phases/01-a/02-b', files: [{ path: 'main.py', text: 'print(1)' }], entry: 'main.py' }, { onOutput: (stream, text) => output.push([stream, text]) });
  const message = workers[0].last('run');
  assert.equal(message.lessonPath, 'phases/01-a/02-b');
  assert.equal(message.entry, 'main.py');
  assert.equal(message.pyodideUrl, 'https://example.test/pyodide/');
  boot(workers[0]);
  const id = start(workers[0]);
  assert.equal(runtime.state, 'running');
  workers[0].send({ type: 'out', id, chunks: [[1, 'step 1\r'], [2, 'warn\n']] });
  workers[0].send({ type: 'out', id, chunks: [[1, 'step 2\r\n']] });
  workers[0].send({ type: 'done', id, result: ok() });
  assert.deepEqual(await pending, ok());
  assert.deepEqual(output, [['stdout', 'step 1\r'], ['stderr', 'warn\n'], ['stdout', 'step 2\r\n']]);
  assert.equal(runtime.state, 'ready');
});

test('stop resolves the run as stopped and the next run uses a fresh worker', async () => {
  const { runtime, workers, statuses } = harness();
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  boot(workers[0]);
  const id = start(workers[0]);
  runtime.stop();
  const result = await pending;
  assert.equal(result.status, 'stopped');
  assert.equal(result.exitCode, 130);
  assert.equal(result.error, null);
  assert.equal(workers[0].terminated, true);
  assert.equal(workers.length, 2);
  assert.equal(runtime.state, 'booting');
  assert.ok(statuses.includes('booting stopped'));
  workers[0].send({ type: 'out', id, chunks: [[1, 'late']] });
  workers[0].send({ type: 'done', id, result: ok() });
  const again = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  assert.equal(workers[1].last('run').type, 'run');
  boot(workers[1]);
  const next = start(workers[1]);
  workers[1].send({ type: 'done', id: next, result: ok() });
  assert.equal((await again).status, 'ok');
});

test('a spare worker loads in idle time and takes over after a stop without a cold start', async () => {
  const { runtime, workers, idles } = harness({ spare: true });
  runtime.warm();
  boot(workers[0]);
  assert.equal(idles.length, 1);
  idles.shift()();
  assert.equal(workers.length, 2);
  assert.equal(workers[1].messages[0].type, 'boot');
  boot(workers[1]);
  assert.equal(runtime.state, 'ready');
  const first = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  start(workers[0]);
  runtime.stop();
  assert.equal((await first).status, 'stopped');
  assert.equal(runtime.state, 'ready');
  assert.equal(workers.length, 2);
  const second = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  const id = start(workers[1]);
  workers[1].send({ type: 'done', id, result: ok(), packages: ['numpy'] });
  assert.equal((await second).status, 'ok');
  assert.equal(idles.length, 1);
  idles.shift()();
  assert.equal(workers.length, 3);
  assert.deepEqual(workers[2].messages[0].packages, ['numpy']);
});

test('the spare is not started while a run is active', () => {
  const { runtime, workers, idles } = harness({ spare: true });
  runtime.warm();
  boot(workers[0]);
  runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  idles.shift()();
  assert.equal(workers.length, 1);
});

test('limitMs ends a run that the worker does not end itself', async () => {
  const { runtime, workers } = harness({ graceMs: 5 });
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' }, { limitMs: 20 });
  assert.equal(workers[0].last('run').limitMs, 20);
  boot(workers[0]);
  start(workers[0]);
  const result = await pending;
  assert.equal(result.status, 'timeout');
  assert.equal(result.exitCode, 124);
  assert.equal(result.error.type, 'Timeout');
  assert.equal(result.error.message, 'The program ran for more than 20 milliseconds, so it was stopped.');
  assert.equal(workers[0].terminated, true);
});

test('a timeout result from the worker keeps the worker', async () => {
  const { runtime, workers } = harness({ graceMs: 50 });
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' }, { limitMs: 1000 });
  boot(workers[0]);
  const id = start(workers[0]);
  const timeout = { status: 'timeout', exitCode: 124, ms: 1000, truncated: false, error: { type: 'Timeout', message: 'm', file: 'main.py', line: 3, traceback: '', reason: 'timeout', hint: null } };
  workers[0].send({ type: 'done', id, result: timeout });
  assert.deepEqual(await pending, timeout);
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(workers[0].terminated, false);
  assert.equal(workers.length, 1);
});

test('evaluate sends the source, and figures and truncation reach the caller', async () => {
  const { runtime, workers } = harness();
  const figures = [];
  const pending = runtime.evaluate('x + 1', { onFigure: figure => figures.push(figure), outputLimit: 10 });
  const message = workers[0].last('eval');
  assert.equal(message.source, 'x + 1');
  assert.equal(message.outputLimit, 10);
  boot(workers[0]);
  workers[0].send({ type: 'status', phase: 'running', id: message.id });
  workers[0].send({ type: 'figure', id: message.id, mime: 'image/png', dataUrl: 'data:image/png;base64,AA', name: 'Figure 1' });
  workers[0].send({ type: 'out', id: message.id, chunks: [], truncated: true });
  workers[0].send({ type: 'done', id: message.id, result: ok({ truncated: true }) });
  assert.equal((await pending).truncated, true);
  assert.deepEqual(figures, [{ mime: 'image/png', dataUrl: 'data:image/png;base64,AA', name: 'Figure 1' }]);
});

test('a new run stops the active one first', async () => {
  const { runtime, workers } = harness();
  const first = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  boot(workers[0]);
  start(workers[0]);
  const second = runtime.run({ lessonPath: 'p/b', files: [], entry: 'main.py' });
  assert.equal((await first).status, 'stopped');
  assert.equal(workers[1].last('run').lessonPath, 'p/b');
  boot(workers[1]);
  const id = start(workers[1]);
  workers[1].send({ type: 'done', id, result: ok() });
  assert.equal((await second).status, 'ok');
});

test('a worker crash resolves the run with an error and does not start a loop of workers', async () => {
  const { runtime, workers } = harness();
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  workers[0].onerror({ message: 'boom' });
  const result = await pending;
  assert.equal(result.status, 'error');
  assert.equal(result.error.type, 'RuntimeError');
  assert.equal(workers.length, 1);
  assert.equal(runtime.state, 'idle');
  runtime.warm();
  assert.equal(workers.length, 2);
});

test('a fatal Python error replaces the worker after the run ends', async () => {
  const { runtime, workers } = harness();
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  boot(workers[0]);
  const id = start(workers[0]);
  workers[0].send({ type: 'fatal' });
  workers[0].send({ type: 'done', id, result: { status: 'error', exitCode: 1, ms: 1, truncated: false, error: { type: 'RuntimeError', message: 'x' } } });
  assert.equal((await pending).status, 'error');
  assert.equal(workers[0].terminated, true);
  assert.equal(workers.length, 2);
});

test('a failed boot goes back to idle and the next warm retries in the same worker', () => {
  const { runtime, workers } = harness();
  runtime.warm();
  workers[0].send({ type: 'status', phase: 'failed', detail: 'offline' });
  assert.equal(runtime.state, 'idle');
  runtime.warm();
  assert.equal(workers.length, 1);
  assert.equal(workers[0].messages.filter(message => message.type === 'boot').length, 2);
});

test('a run whose boot fails resolves the load error and leaves the runtime idle', async () => {
  const { runtime, workers } = harness();
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  const id = workers[0].last('run').id;
  workers[0].send({ type: 'status', phase: 'failed', detail: 'offline' });
  const failed = { status: 'error', exitCode: 1, ms: 0, truncated: false, error: { type: 'LoadError', message: 'offline' } };
  workers[0].send({ type: 'done', id, result: failed, packages: [] });
  assert.deepEqual(await pending, failed);
  assert.equal(runtime.state, 'idle');
  runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  assert.equal(runtime.state, 'booting');
  assert.equal(workers.length, 1);
});

test('dispose ends everything and resolves the pending run as stopped', async () => {
  const { runtime, workers } = harness({ spare: true });
  const pending = runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' });
  runtime.dispose();
  assert.equal((await pending).status, 'stopped');
  assert.equal(workers[0].terminated, true);
  assert.equal(runtime.state, 'idle');
  assert.equal((await runtime.run({ lessonPath: 'p/a', files: [], entry: 'main.py' })).status, 'error');
});
