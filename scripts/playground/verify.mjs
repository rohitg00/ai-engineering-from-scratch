#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createNodeRuntime, PYODIDE_VERSION, REPO_ROOT } from './node-runtime.mjs';

const require = createRequire(import.meta.url);
const { lessonDirs, runFiles, supportHash, entryOf } = require('../../site/build-playground.js');
const { fileContent } = require('../../site/playground-loader.js');
const { PYODIDE_VERSION: SITE_PYODIDE_VERSION } = require('../../site/build-practice.js');

export const COMPAT = path.join(REPO_ROOT, 'scripts', 'playground', 'compat.json');
const SECOND_STEPS = [5, 10, 30, 60, 120, 300];
const LIMITS = new Set(['threads', 'process', 'network', 'async', 'input']);
const FILE_ERRORS = new Set(['FileNotFoundError', 'IsADirectoryError', 'NotADirectoryError', 'PermissionError']);
const ASYNC_CALL = /\basyncio\.run\(|\.run_until_complete\(|\basyncio\.Runner\(/;
const SCAN = `
import json, sys
from pyodide.code import find_imports
def scan(sources):
    found = {}
    for name, texts in sources.items():
        modules = set()
        for text in texts:
            try:
                modules.update(module.split(".")[0] for module in find_imports(text))
            except SyntaxError:
                pass
        found[name] = sorted(modules)
    return found
print(json.dumps({"stdlib": sorted(sys.stdlib_module_names), "imports": scan(json.loads(SOURCES))}))
`;

function parseArgs(argv) {
  const options = { write: false, check: false, only: null, pool: Math.min(8, os.availableParallelism()), limitMs: 0, root: REPO_ROOT, out: COMPAT };
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index];
    if (flag === '--write') options.write = true;
    else if (flag === '--check') options.check = true;
    else if (flag === '--only') options.only = new RegExp(argv[++index]);
    else if (flag === '--pool') options.pool = Math.max(1, Number(argv[++index]));
    else if (flag === '--limit') options.limitMs = Number(argv[++index]) * 1000;
    else if (flag === '--root') options.root = path.resolve(argv[++index]);
    else if (flag === '--out') options.out = path.resolve(argv[++index]);
    else throw new Error('Unknown flag ' + flag + '. Use --write, --check, --only <regex>, --pool <n>, --limit <seconds>, --root <dir> or --out <file>.');
  }
  return options;
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortKeys(value[key])]));
}

export function format(compat) {
  return JSON.stringify(sortKeys(compat), null, 1) + '\n';
}

export function roundSeconds(ms) {
  if (ms < 2000) return undefined;
  const seconds = ms / 1000;
  return SECOND_STEPS.find(step => seconds <= step) || Math.ceil(seconds / 300) * 300;
}

export function runPayload(root, lesson) {
  const run = runFiles(root, lesson);
  const code = path.join(root, lesson, 'code');
  const shown = run.files.filter(file => file.name.endsWith('.py')).map(file => ({ path: file.name, text: fs.readFileSync(path.join(code, file.name), 'utf8') }));
  const support = run.support.map(name => ({ path: name, text: fileContent(new Uint8Array(fs.readFileSync(path.join(code, name)))) }));
  return { run, payload: shown.concat(support) };
}

function inventory(root, only = null) {
  const items = [];
  for (const lesson of lessonDirs(root)) {
    if (only && !only.test(lesson)) continue;
    const { run, payload } = runPayload(root, lesson);
    const files = run.files.map(file => file.name);
    if (!files.length) continue;
    const python = payload.filter(file => file.path.endsWith('.py') && typeof file.text === 'string').map(file => file.text);
    const local = new Set(payload.flatMap(file => file.path.replace(/\.py$/, '').split('/')));
    items.push({ lesson, files, entry: entryOf(run.files), payload, python, sources: python.join('\n'), local, siblings: run.siblings, over: run.over, supportHash: supportHash(run.support) });
  }
  return items;
}

const SLOW_MS = 60_000;
const RUN_LIMIT_MS = 120_000;
const CHECK_LIMIT_MS = 600_000;
const LOAD_FAILED = 'Python packages did not load, so the results are not valid.';

function lockImports() {
  const lock = require('pyodide/pyodide-lock.json');
  const map = new Map();
  for (const [name, info] of Object.entries(lock.packages)) {
    for (const module of info.imports || []) if (!map.has(module)) map.set(module, name);
  }
  return map;
}

async function scanImports(runtime, items) {
  const sources = Object.fromEntries(items.map(item => [item.lesson, item.python]));
  let output = '';
  const result = await runtime.evaluate('SOURCES = ' + JSON.stringify(JSON.stringify(sources)) + '\n' + SCAN, { onOutput: (stream, text) => { if (stream === 'stdout') output += text; } });
  if (result.status !== 'ok') throw new Error('The import scan failed: ' + (result.error && result.error.message));
  const { stdlib, imports } = JSON.parse(output);
  const stdlibNames = new Set(stdlib);
  const available = lockImports();
  const used = new Set();
  for (const item of items) {
    const names = (imports[item.lesson] || []).filter(name => !stdlibNames.has(name) && !item.local.has(name));
    for (const name of names) if (available.has(name)) used.add(name);
    item.modules = names.filter(name => available.has(name));
    item.packages = [...new Set(item.modules.map(name => available.get(name)))].sort();
    item.needs = names.filter(name => !available.has(name)).sort();
  }
  return [...used].sort();
}

function lastLine(text) {
  const lines = String(text || '').trim().split('\n').filter(Boolean);
  return (lines[lines.length - 1] || '').slice(0, 240);
}

function missingModule(error) {
  const match = /No module named '([^'.]+)/.exec(error.message || '');
  return match ? match[1] : '';
}

export function classify(item, result = null, stderr = '', slowMs = SLOW_MS) {
  if (!item.files.some(name => name.endsWith('.py'))) return { entry: { status: 'skip', reason: 'no-python' } };
  if (!item.entry) return { entry: { status: 'skip', reason: 'no-entry' } };
  const base = { entry: item.entry };
  if (item.over) return { entry: { ...base, status: 'skip', reason: 'large' }, detail: item.over };
  const error = result.error || {};
  const detail = error.type ? lastLine(error.type + ': ' + error.message) : lastLine(stderr);
  if (result.status === 'ok' && result.exitCode === 0 && result.ms > slowMs) {
    return { entry: { ...base, status: 'error', reason: 'timeout' }, detail: 'ran for ' + Math.round(result.ms / 1000) + ' s here, too close to the ' + RUN_LIMIT_MS / 1000 + ' s limit of the browser' };
  }
  if (result.status === 'ok' && result.exitCode === 0) {
    const entry = { ...base, status: 'ok' };
    if (item.packages.length) entry.packages = item.packages;
    if (item.supportHash) entry.supportHash = item.supportHash;
    const seconds = roundSeconds(result.ms);
    if (seconds) entry.seconds = seconds;
    if (ASYNC_CALL.test(item.sources)) entry.jspi = true;
    return { entry };
  }
  if (error.type === 'LoadError') return { entry: { ...base, status: 'error', reason: 'error' }, detail, load: true };
  if (item.needs.length) return { entry: { ...base, status: 'skip', reason: 'packages', needs: item.needs }, detail };
  if (result.status === 'timeout') return { entry: { ...base, status: 'error', reason: 'timeout' }, detail: error.message };
  if (result.status === 'ok') {
    const reason = LIMITS.has((result.blocked || [])[0]) ? result.blocked[0] : 'error';
    return { entry: { ...base, status: 'error', reason }, detail: 'exit code ' + result.exitCode + (detail ? ': ' + detail : '') };
  }
  if (LIMITS.has(error.reason)) return { entry: { ...base, status: 'error', reason: error.reason }, detail };
  if (error.type === 'ModuleNotFoundError' || error.type === 'ImportError') {
    const name = missingModule(error);
    if ((item.modules || []).includes(name)) return { entry: { ...base, status: 'error', reason: 'error' }, detail, load: true };
    if (name && !item.local.has(name)) return { entry: { ...base, status: 'skip', reason: 'packages', needs: [name] }, detail };
    if (item.siblings.length || name) return { entry: { ...base, status: 'error', reason: 'files' }, detail };
  }
  if (FILE_ERRORS.has(error.type)) return { entry: { ...base, status: 'error', reason: 'files' }, detail };
  return { entry: { ...base, status: 'error', reason: 'error' }, detail };
}

export async function retryTimeouts(runnable, outcomes, recordedOk, runAlone) {
  if (!recordedOk) return;
  for (const item of runnable) {
    const first = outcomes.get(item.lesson);
    if (!first || first.entry.reason !== 'timeout' || !recordedOk(item.lesson)) continue;
    outcomes.set(item.lesson, { ...(await runAlone(item)), retried: first.detail || 'timeout' });
  }
}

export async function verify({ root = REPO_ROOT, only = null, pool = 4, limitMs = RUN_LIMIT_MS, slowMs = SLOW_MS, retry = null, onProgress = () => {} } = {}) {
  const items = inventory(root, only);
  const runnable = items.filter(item => item.entry && !item.over);
  const scanner = createNodeRuntime();
  const modules = await scanImports(scanner, items);
  if (modules.length) {
    const downloaded = await scanner.evaluate('def download():\n' + modules.map(name => '    import ' + name).join('\n'));
    if (downloaded.status !== 'ok') throw new Error(LOAD_FAILED);
  }
  scanner.dispose();
  const outcomes = new Map();
  const runItem = async (runtime, item, limit = limitMs) => {
    let stderr = '';
    const result = await runtime.run(
      { lessonPath: item.lesson, files: item.payload, entry: item.entry },
      { limitMs: limit, outputLimit: 200_000, onOutput: (stream, text) => { if (stream === 'stderr') stderr = (stderr + text).slice(-4000); } },
    );
    return classify(item, result, stderr, slowMs);
  };
  let next = 0;
  const workers = Array.from({ length: Math.min(pool, runnable.length) }, async () => {
    const runtime = createNodeRuntime();
    while (next < runnable.length) {
      const item = runnable[next++];
      outcomes.set(item.lesson, await runItem(runtime, item));
      onProgress(outcomes.size, runnable.length, item.lesson);
    }
    runtime.dispose();
  });
  await Promise.all(workers);
  await retryTimeouts(runnable, outcomes, retry, async item => {
    const runtime = createNodeRuntime();
    try {
      return await runItem(runtime, item, Math.min(limitMs, slowMs));
    } finally {
      runtime.dispose();
    }
  });
  const lessons = {};
  const report = [];
  for (const item of items) {
    const outcome = outcomes.get(item.lesson) || classify(item);
    lessons[item.lesson] = outcome.entry;
    report.push({ lesson: item.lesson, ...outcome });
  }
  return { compat: { pyodide: PYODIDE_VERSION, lessons }, report };
}

function withoutSeconds(compat) {
  const lessons = {};
  for (const [lesson, entry] of Object.entries(compat.lessons)) {
    const { seconds, ...rest } = entry;
    lessons[lesson] = rest;
  }
  return { ...compat, lessons };
}

function merge(previous, next, only) {
  if (!only || !previous) return next;
  const lessons = Object.fromEntries(Object.entries(previous.lessons).filter(([lesson]) => !only.test(lesson)));
  return { ...next, lessons: { ...lessons, ...next.lessons } };
}

export function differences(previous, next, only = null) {
  const before = withoutSeconds(previous).lessons;
  const after = withoutSeconds(next).lessons;
  const names = new Set([...Object.keys(before), ...Object.keys(after)].filter(lesson => !only || only.test(lesson)));
  const tooSlow = entry => !!entry && entry.reason === 'timeout';
  const same = (was, now) => format(was || null) === format(now || null) || (tooSlow(was) && !!now && (now.status === 'ok' || tooSlow(now)));
  const changed = [...names].filter(lesson => !same(before[lesson], after[lesson])).sort();
  if (previous.pyodide !== next.pyodide) changed.unshift('pyodide ' + previous.pyodide + ' -> ' + next.pyodide);
  return changed;
}

export function summary(report) {
  const counts = {};
  for (const row of report) {
    const key = row.entry.reason || row.entry.status;
    counts[key] = (counts[key] || 0) + 1;
  }
  const lines = Object.entries(counts).sort().map(([key, count]) => key.padEnd(12) + count);
  lines.push('total'.padEnd(12) + report.length);
  for (const row of report) {
    if (row.entry.status === 'ok' || row.entry.reason === 'packages' || !row.entry.entry) continue;
    lines.push('  ' + row.entry.reason.padEnd(9) + row.lesson + '  ' + (row.detail || ''));
  }
  const retried = report.filter(row => row.retried);
  if (retried.length) lines.push('rerun alone after a timeout in the pool: ' + retried.length);
  for (const row of retried) {
    lines.push('  ' + (row.entry.reason || row.entry.status).padEnd(9) + row.lesson + '  first run: ' + row.retried + (row.entry.status === 'ok' ? '' : '; alone: ' + (row.detail || row.entry.reason)));
  }
  return lines.join('\n');
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (PYODIDE_VERSION !== SITE_PYODIDE_VERSION) throw new Error('node_modules has pyodide ' + PYODIDE_VERSION + ' but the site loads ' + SITE_PYODIDE_VERSION + '. Run npm install.');
  if (!(typeof WebAssembly === 'object' && 'Suspending' in WebAssembly)) throw new Error('This Node.js cannot switch WebAssembly stacks, so asyncio lessons would fail here and pass in Chrome. Use Node.js 24 or later.');
  const started = Date.now();
  const checkOnly = options.check && !options.write;
  const previous = fs.existsSync(options.out) ? JSON.parse(fs.readFileSync(options.out, 'utf8')) : null;
  const { compat, report } = await verify({
    ...options,
    retry: checkOnly && previous ? lesson => (previous.lessons[lesson] || {}).status === 'ok' : null,
    limitMs: options.limitMs || (checkOnly ? CHECK_LIMIT_MS : RUN_LIMIT_MS),
    slowMs: checkOnly ? RUN_LIMIT_MS : SLOW_MS,
    onProgress: (done, total) => {
      if (process.stderr.isTTY || done % 50 === 0 || done === total) process.stderr.write('\r' + done + '/' + total);
    },
  });
  process.stderr.write('\n');
  console.log(summary(report));
  console.log('verified ' + report.length + ' lessons in ' + Math.round((Date.now() - started) / 1000) + ' s with pyodide ' + PYODIDE_VERSION);
  if (report.some(row => row.load)) throw new Error(LOAD_FAILED);
  const next = merge(previous, compat, options.only);
  if (options.write) {
    fs.writeFileSync(options.out, format(next));
    console.log('wrote ' + path.relative(process.cwd(), options.out));
  }
  if (options.check) {
    const changed = previous ? differences(previous, next, options.only) : ['the file is missing'];
    if (changed.length) {
      console.log(path.relative(process.cwd(), options.out) + ' is stale. Run node scripts/playground/verify.mjs --write. Changed:\n  ' + changed.join('\n  '));
      process.exitCode = 1;
    } else if (format(previous) !== format(next)) console.log('Only run times changed. The file is current.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message || error);
    process.exit(2);
  });
}
