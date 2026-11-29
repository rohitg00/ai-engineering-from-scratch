import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import test from 'node:test';
import { PYODIDE_VERSION, REPO_ROOT } from './node-runtime.mjs';
import { COMPAT, classify, differences, format, roundSeconds, verify } from './verify.mjs';

const require = createRequire(import.meta.url);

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

function fixtureRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'playground-verify-'));
  for (const [lesson, files] of Object.entries(FIXTURES)) {
    const dir = path.join(root, 'phases', '01-fixtures', lesson);
    fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'docs', 'en.md'), '# ' + lesson + '\n');
    fs.mkdirSync(path.join(dir, 'code'));
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, 'code', name), text);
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
});

test('classify maps run results to reasons', () => {
  const item = { files: ['main.py'], entry: 'main.py', packages: [], needs: [], local: new Set(['main', 'helper']), siblings: [], sources: '' };
  const error = (type, message, extra = {}) => ({ status: 'error', exitCode: 1, ms: 1, error: { type, message, reason: null, ...extra } });
  assert.deepEqual(classify(item, { status: 'ok', exitCode: 0, ms: 2500 }).entry, { entry: 'main.py', status: 'ok', seconds: 5 });
  assert.equal(classify({ ...item, sources: 'asyncio.run(main())' }, { status: 'ok', exitCode: 0, ms: 1 }).entry.jspi, true);
  assert.equal(classify(item, error('RuntimeError', "can't start new thread", { reason: 'threads' })).entry.reason, 'threads');
  assert.equal(classify(item, { status: 'ok', exitCode: 1, ms: 1, blocked: ['process'] }).entry.reason, 'process');
  assert.deepEqual(classify(item, error('ModuleNotFoundError', "No module named 'tkinter'")).entry, { entry: 'main.py', status: 'skip', reason: 'packages', needs: ['tkinter'] });
  assert.equal(classify(item, error('ModuleNotFoundError', "No module named 'helper'")).entry.reason, 'files');
  assert.equal(classify({ ...item, needs: ['torch'] }, error('AttributeError', 'x')).entry.reason, 'packages');
  assert.equal(classify(item, error('FileNotFoundError', 'missing')).entry.reason, 'files');
  assert.equal(classify(item, { status: 'timeout', exitCode: 124, ms: 1, error: { type: 'Timeout', message: 'slow' } }).entry.reason, 'timeout');
  assert.equal(classify(item, error('LoadError', 'offline')).load, true);
  assert.deepEqual(classify({ ...item, files: ['main.ts'] }).entry, { status: 'skip', reason: 'no-python' });
  assert.deepEqual(classify({ ...item, files: ['a.py', 'b.py'], entry: '' }).entry, { status: 'skip', reason: 'no-entry' });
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
  fs.rmSync(root, { recursive: true, force: true });
});
