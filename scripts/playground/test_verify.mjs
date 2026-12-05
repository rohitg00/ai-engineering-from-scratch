import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import { PYODIDE_VERSION, REPO_ROOT } from './node-runtime.mjs';
import { COMPAT, classify, differences, format, retryTimeouts, roundSeconds, runPayload, summary, verify } from './verify.mjs';

const require = createRequire(import.meta.url);
const { buildMap, runFiles, supportHash } = require('../../site/build-playground.js');

const FIXTURES = {
  '01-ok': { 'main.py': 'print("hello")\n' },
  '02-packages': { 'main.py': 'import torch\nprint(torch.zeros(1))\n' },
  '03-optional': { 'main.py': 'try:\n    import torch\nexcept ImportError:\n    torch = None\nprint("fallback" if torch is None else "torch")\n' },
  '04-no-python': { 'main.ts': 'console.log(1);\n' },
  '05-no-entry': { 'a.py': 'print(1)\n', 'b.py': 'print(2)\n' },
  '06-threads': { 'main.py': 'import threading\nthreading.Thread(target=print).start()\n' },
  '07-files': { 'main.py': 'open("data.csv").read()\n' },
  '08-error': { 'main.py': 'raise ValueError("lesson bug")\n' },
  '09-timeout': { 'main.py': 'while True:\n    pass\n' },
  '10-process': { 'main.py': 'import subprocess\nsubprocess.run(["ls"])\n' },
  '11-exit': { 'main.py': 'import sys\nsys.exit(4)\n' },
  '12-numpy': { 'main.py': 'import numpy as np\nprint(np.arange(3).sum())\n' },
};

const SUPPORT_MAIN = [
  'import importlib.util, json, os',
  'here = os.path.dirname(os.path.abspath(__file__))',
  'spec = importlib.util.spec_from_file_location("helper", os.path.join(here, "..", "..", "14-helper", "code", "main.py"))',
  'helper = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(helper)',
  'points = json.load(open("data/points.json"))',
  'report = open("../outputs/report.txt").read().strip()',
  'blob = open("blob.bin", "rb").read()',
  'assert blob == bytes(range(256)), blob[:8]',
  'print(len(points), report, helper.VALUE)',
  '',
].join('\n');

const TREES = {
  '13-support': {
    'code/main.py': SUPPORT_MAIN,
    'code/data/points.json': '[1, 2, 3]\n',
    'code/blob.bin': Buffer.from(Array.from({ length: 256 }, (_, index) => index)),
    'outputs/report.txt': 'report ready\n',
  },
  '14-helper': { 'code/main.py': 'VALUE = 42\nif __name__ == "__main__":\n    print(VALUE)\n' },
  '15-large': { 'code/main.py': 'print("too big")\n', 'code/big.bin': Buffer.alloc(1_000_001) },
};

function fixtureRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'playground-verify-'));
  const trees = Object.fromEntries(Object.entries(FIXTURES).map(([lesson, files]) => [lesson, Object.fromEntries(Object.entries(files).map(([name, text]) => ['code/' + name, text]))]));
  for (const [lesson, files] of Object.entries({ ...trees, ...TREES })) {
    const dir = path.join(root, 'phases', '01-fixtures', lesson);
    fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'docs', 'en.md'), '# ' + lesson + '\n');
    for (const [name, text] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), text);
    }
  }
  return root;
}

test('the pyodide pin matches the version the site loads and the version in compat.json', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
  const { PYODIDE_VERSION: site } = require('../../site/build-practice.js');
  assert.equal(pkg.devDependencies.pyodide, site);
  assert.equal(PYODIDE_VERSION, site);
  assert.equal(JSON.parse(fs.readFileSync(COMPAT, 'utf8')).pyodide, site);
});

test('run times round up to coarse steps and short runs have none', () => {
  assert.equal(roundSeconds(1999), undefined);
  assert.equal(roundSeconds(2000), 5);
  assert.equal(roundSeconds(5001), 10);
  assert.equal(roundSeconds(29_000), 30);
  assert.equal(roundSeconds(61_000), 120);
  assert.equal(roundSeconds(1_000_000), 1200);
});

test('the file format sorts keys and ends with a newline', () => {
  assert.equal(format({ b: 1, a: { d: [2, 1], c: 0 } }), '{\n "a": {\n  "c": 0,\n  "d": [\n   2,\n   1\n  ]\n },\n "b": 1\n}\n');
});

test('differences ignore run times and report changed lessons', () => {
  const before = { pyodide: '1', lessons: { a: { status: 'ok', seconds: 5 }, b: { status: 'ok' } } };
  const after = { pyodide: '1', lessons: { a: { status: 'ok', seconds: 10 }, b: { status: 'error', reason: 'error' }, c: { status: 'ok' } } };
  assert.deepEqual(differences(before, after), ['b', 'c']);
  assert.deepEqual(differences(before, after, /^a$/), []);
  const slow = { pyodide: '1', lessons: { a: { entry: 'main.py', status: 'error', reason: 'timeout' }, b: { entry: 'main.py', status: 'ok' } } };
  assert.deepEqual(differences(slow, { pyodide: '1', lessons: { a: { entry: 'main.py', status: 'ok', seconds: 300 }, b: { entry: 'main.py', status: 'ok' } } }), []);
  assert.deepEqual(differences(slow, { pyodide: '1', lessons: { a: { entry: 'main.py', status: 'error', reason: 'error' }, b: { entry: 'main.py', status: 'error', reason: 'timeout' } } }), ['a', 'b']);
});

test('classify maps run results to reasons', () => {
  const item = { files: ['main.py'], entry: 'main.py', packages: [], needs: [], local: new Set(['main', 'helper']), siblings: [], sources: '' };
  const error = (type, message, extra = {}) => ({ status: 'error', exitCode: 1, ms: 1, error: { type, message, reason: null, ...extra } });
  assert.deepEqual(classify(item, { status: 'ok', exitCode: 0, ms: 2500 }).entry, { entry: 'main.py', status: 'ok', seconds: 5 });
  assert.equal(classify(item, { status: 'ok', exitCode: 0, ms: 61_000 }).entry.reason, 'timeout');
  assert.equal(classify(item, { status: 'ok', exitCode: 0, ms: 61_000 }, '', Infinity).entry.status, 'ok');
  assert.equal(classify(item, { status: 'ok', exitCode: 0, ms: 61_000 }, '', 120_000).entry.status, 'ok');
  assert.equal(classify(item, { status: 'ok', exitCode: 0, ms: 121_000 }, '', 120_000).entry.reason, 'timeout');
  assert.equal(classify({ ...item, sources: 'asyncio.run(main())' }, { status: 'ok', exitCode: 0, ms: 1 }).entry.jspi, true);
  assert.equal(classify(item, error('RuntimeError', "can't start new thread", { reason: 'threads' })).entry.reason, 'threads');
  assert.equal(classify(item, { status: 'ok', exitCode: 1, ms: 1, blocked: ['process'] }).entry.reason, 'process');
  assert.deepEqual(classify(item, error('ModuleNotFoundError', "No module named 'tkinter'")).entry, { entry: 'main.py', status: 'skip', reason: 'packages', needs: ['tkinter'] });
  const unloaded = classify({ ...item, modules: ['numpy'], packages: ['numpy'] }, error('ModuleNotFoundError', "No module named 'numpy'"));
  assert.equal(unloaded.load, true);
  assert.equal(unloaded.entry.status, 'error');
  assert.equal(classify(item, error('ModuleNotFoundError', "No module named 'helper'")).entry.reason, 'files');
  assert.equal(classify({ ...item, needs: ['torch'] }, error('AttributeError', 'x')).entry.reason, 'packages');
  assert.equal(classify(item, error('FileNotFoundError', 'missing')).entry.reason, 'files');
  assert.equal(classify(item, { status: 'timeout', exitCode: 124, ms: 1, error: { type: 'Timeout', message: 'slow' } }).entry.reason, 'timeout');
  assert.equal(classify(item, error('LoadError', 'offline')).load, true);
  assert.deepEqual(classify({ ...item, files: ['main.ts'] }).entry, { status: 'skip', reason: 'no-python' });
  assert.deepEqual(classify({ ...item, files: ['a.py', 'b.py'], entry: '' }).entry, { status: 'skip', reason: 'no-entry' });
});

test('a check reruns a lesson recorded as ok alone before it counts a timeout', async () => {
  const ok = { entry: { entry: 'main.py', status: 'ok' } };
  const slow = seconds => ({ entry: { entry: 'main.py', status: 'error', reason: 'timeout' }, detail: 'ran for ' + seconds + ' s here, too close to the 120 s limit of the browser' });
  const broken = { entry: { entry: 'main.py', status: 'error', reason: 'error' }, detail: 'ValueError: lesson bug' };
  const recorded = { pyodide: '1', lessons: {
    'p/busy-runner': { entry: 'main.py', status: 'ok', seconds: 60 },
    'p/really-slow': { entry: 'main.py', status: 'ok', seconds: 60 },
    'p/known-slow': { entry: 'main.py', status: 'error', reason: 'timeout' },
    'p/broken': { entry: 'main.py', status: 'ok' },
    'p/fine': { entry: 'main.py', status: 'ok' },
  } };
  const runnable = Object.keys(recorded.lessons).concat('p/new-and-slow').map(lesson => ({ lesson }));
  const pooled = () => new Map([['p/busy-runner', slow(131)], ['p/really-slow', slow(142)], ['p/known-slow', slow(200)], ['p/broken', broken], ['p/fine', ok], ['p/new-and-slow', slow(129)]]);
  const alone = { 'p/busy-runner': ok, 'p/really-slow': slow(140) };
  const recordedOk = lesson => (recorded.lessons[lesson] || {}).status === 'ok';
  const compatOf = outcomes => ({ pyodide: '1', lessons: Object.fromEntries(Array.from(outcomes, ([lesson, outcome]) => [lesson, outcome.entry])) });
  const reportOf = outcomes => Array.from(outcomes, ([lesson, outcome]) => ({ lesson, ...outcome }));

  const first = pooled();
  assert.deepEqual(differences(recorded, compatOf(first)), ['p/broken', 'p/busy-runner', 'p/new-and-slow', 'p/really-slow'], 'without the rerun a busy runner marks the file stale');

  const outcomes = pooled();
  const reruns = [];
  let running = 0;
  await retryTimeouts(runnable, outcomes, recordedOk, async item => {
    assert.equal(running++, 0, 'reruns go one at a time, outside the pool');
    reruns.push(item.lesson);
    await new Promise(resolve => setTimeout(resolve, 1));
    running--;
    return alone[item.lesson];
  });
  assert.deepEqual(reruns, ['p/busy-runner', 'p/really-slow'], 'one rerun each, only for lessons recorded as ok that timed out');
  assert.deepEqual(outcomes.get('p/busy-runner').entry, ok.entry);
  assert.equal(outcomes.get('p/really-slow').entry.reason, 'timeout', 'a second timeout counts');
  assert.deepEqual(differences(recorded, compatOf(outcomes)), ['p/broken', 'p/new-and-slow', 'p/really-slow']);
  for (const lesson of ['p/known-slow', 'p/broken', 'p/fine', 'p/new-and-slow']) assert.deepEqual(outcomes.get(lesson), first.get(lesson), lesson);

  const text = summary(reportOf(outcomes));
  assert.match(text, /\n {2}timeout {2}p\/really-slow {2}ran for 140 s here, too close to the 120 s limit of the browser\n/);
  assert.match(text, /\nrerun alone after a timeout in the pool: 2\n {2}ok {7}p\/busy-runner {2}first run: ran for 131 s here[^\n]*\n {2}timeout {2}p\/really-slow {2}first run: ran for 142 s here[^\n]*; alone: ran for 140 s here[^\n]*$/);
  assert.doesNotMatch(summary(reportOf(first)), /rerun alone/);

  const written = pooled();
  await retryTimeouts(runnable, written, null, async () => { throw new Error('a write never reruns a lesson'); });
  assert.deepEqual(written, first);
  assert.equal(compatOf(written).lessons['p/busy-runner'].reason, 'timeout', '--write still records what it measured');
});

test('verify reruns a recorded lesson that times out and keeps the timeout when it happens twice', { timeout: 180_000 }, async () => {
  const root = fixtureRoot();
  const asked = [];
  const { compat, report } = await verify({ root, only: /0[19]-/, pool: 2, limitMs: 1500, retry: lesson => { asked.push(lesson); return true; } });
  assert.deepEqual(asked, ['phases/01-fixtures/09-timeout']);
  assert.equal(compat.lessons['phases/01-fixtures/09-timeout'].reason, 'timeout');
  assert.deepEqual(compat.lessons['phases/01-fixtures/01-ok'], { entry: 'main.py', status: 'ok' });
  const row = report.find(item => item.lesson.endsWith('09-timeout'));
  assert.ok(row.retried);
  assert.equal(report.find(item => item.lesson.endsWith('01-ok')).retried, undefined);
  fs.rmSync(root, { recursive: true, force: true });
});

test('the rerun alone stops at the browser limit, not at the longer check limit', { timeout: 180_000 }, async () => {
  const root = fixtureRoot();
  const { compat, report } = await verify({ root, only: /0[19]-/, pool: 2, limitMs: 3000, slowMs: 1500, retry: () => true });
  const row = report.find(item => item.lesson.endsWith('09-timeout'));
  assert.match(row.retried, /ran for more than 3 seconds/, 'the pooled run gets the check limit');
  assert.match(row.detail, /ran for more than 1\.5 seconds/, 'the rerun gets the browser limit');
  assert.deepEqual(compat.lessons['phases/01-fixtures/01-ok'], { entry: 'main.py', status: 'ok' }, 'a lesson inside the browser limit still passes');
  fs.rmSync(root, { recursive: true, force: true });
});

test('verify classifies fixture lessons in one pass', { timeout: 180_000 }, async () => {
  const root = fixtureRoot();
  const { compat, report } = await verify({ root, pool: 2, limitMs: 1500 });
  const entry = name => compat.lessons['phases/01-fixtures/' + name];
  assert.equal(compat.pyodide, PYODIDE_VERSION);
  assert.deepEqual(entry('01-ok'), { entry: 'main.py', status: 'ok' });
  assert.deepEqual(entry('02-packages'), { entry: 'main.py', status: 'skip', reason: 'packages', needs: ['torch'] });
  assert.deepEqual(entry('03-optional'), { entry: 'main.py', status: 'ok' });
  assert.deepEqual(entry('04-no-python'), { status: 'skip', reason: 'no-python' });
  assert.deepEqual(entry('05-no-entry'), { status: 'skip', reason: 'no-entry' });
  assert.equal(entry('06-threads').reason, 'threads');
  assert.equal(entry('07-files').reason, 'files');
  assert.equal(entry('08-error').reason, 'error');
  assert.equal(entry('09-timeout').reason, 'timeout');
  assert.equal(entry('10-process').reason, 'process');
  assert.equal(entry('11-exit').reason, 'error');
  assert.deepEqual(entry('12-numpy'), { entry: 'main.py', status: 'ok', packages: ['numpy'] });
  assert.match(report.find(row => row.lesson.endsWith('08-error')).detail, /ValueError: lesson bug/);
  const support = runFiles(root, 'phases/01-fixtures/13-support').support;
  assert.deepEqual(support, ['../../14-helper/code/main.py', '../outputs/report.txt', 'blob.bin', 'data/points.json']);
  assert.deepEqual(entry('13-support'), { entry: 'main.py', status: 'ok', supportHash: supportHash(support) });
  assert.deepEqual(entry('14-helper'), { entry: 'main.py', status: 'ok' });
  assert.deepEqual(entry('15-large'), { entry: 'main.py', status: 'skip', reason: 'large' });
  assert.equal(report.find(row => row.lesson.endsWith('15-large')).detail, 'big.bin has 1000001 bytes, over the limit of 1000000 for one file');
  fs.rmSync(root, { recursive: true, force: true });
});

test('the verifier sends each browser lesson exactly the files that the map gives the browser', () => {
  const { map } = buildMap(REPO_ROOT, { practice: {} });
  let binary = 0;
  for (const [lesson, item] of Object.entries(map.lessons)) {
    if (item.run !== 'browser') continue;
    const { payload } = runPayload(REPO_ROOT, lesson);
    const shown = item.files.map(file => file.name).filter(name => name.endsWith('.py'));
    assert.deepEqual(payload.map(file => file.path), shown.concat(item.support || []), lesson);
    for (const file of payload) {
      if (typeof file.text !== 'string') binary += 1;
      assert.ok(typeof file.text === 'string' || (file.text instanceof Uint8Array && !shown.includes(file.path)), lesson + ': ' + file.path);
    }
  }
  assert.ok(binary > 0, 'no browser lesson receives a binary file');
});
