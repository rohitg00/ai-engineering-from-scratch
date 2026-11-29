#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PYODIDE_BASE, PYODIDE_VERSION } = require('./build-practice');

const REPO_ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(__dirname, 'playground', 'src');
const DIST = path.join(__dirname, 'playground', 'dist');
const COMPAT = path.join(REPO_ROOT, 'scripts', 'playground', 'compat.json');
const LANGUAGES = { '.py': 'python', '.ts': 'typescript', '.js': 'javascript', '.rs': 'rust', '.jl': 'julia', '.go': 'go', '.sh': 'shell', '.c': 'c', '.cpp': 'cpp', '.java': 'java' };

function lessonDirs(root) {
  const phases = path.join(root, 'phases');
  const found = [];
  for (const phase of fs.readdirSync(phases).sort()) {
    const phaseDir = path.join(phases, phase);
    if (!fs.statSync(phaseDir).isDirectory()) continue;
    for (const lesson of fs.readdirSync(phaseDir).sort()) {
      if (fs.existsSync(path.join(phaseDir, lesson, 'docs', 'en.md'))) found.push(`phases/${phase}/${lesson}`);
    }
  }
  return found;
}

function codeFiles(root, lesson) {
  const dir = path.join(root, lesson, 'code');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && LANGUAGES[path.extname(entry.name)])
    .map(entry => entry.name)
    .sort();
}

function entryOf(files) {
  const python = files.filter(name => name.endsWith('.py'));
  if (python.includes('main.py')) return 'main.py';
  return python.length === 1 ? python[0] : '';
}

function buildMap(root) {
  const compat = JSON.parse(fs.readFileSync(COMPAT, 'utf8'));
  const lessons = {};
  for (const lesson of lessonDirs(root)) {
    const files = codeFiles(root, lesson);
    if (!files.length) continue;
    const known = compat.lessons[lesson] || {};
    const entry = known.entry || entryOf(files);
    const item = { entry, files };
    if (known.status === 'ok' && entry) {
      item.run = 'browser';
      if (known.packages && known.packages.length) item.packages = known.packages;
      if (known.seconds) item.seconds = known.seconds;
    } else {
      item.run = 'local';
      item.reason = known.reason || (entry ? 'unverified' : 'no-python');
      if (known.needs && known.needs.length) item.needs = known.needs;
    }
    lessons[lesson] = item;
  }
  return { version: 1, pyodide: PYODIDE_BASE, pyodideVersion: PYODIDE_VERSION, languages: LANGUAGES, lessons };
}

const COMPARE_STUBS = path.join(SOURCE, 'ui', 'compare');
const UNBUNDLED = /^(?:shiki\/wasm|shiki\/engine\/oniguruma|@pierre\/highlights|@pierre\/highlights\/themes\/loader|@pierre\/theming\/themes|@pierre\/patches)$/;

const compareStubs = {
  name: 'compare-stubs',
  setup(build) {
    build.onResolve({ filter: /^shiki\/langs$/ }, () => ({ path: path.join(COMPARE_STUBS, 'langs.js') }));
    build.onResolve({ filter: UNBUNDLED }, () => ({ path: path.join(COMPARE_STUBS, 'unbundled.js') }));
  },
};

async function bundle() {
  const esbuild = require('esbuild');
  fs.rmSync(DIST, { recursive: true, force: true });
  const shared = { bundle: true, format: 'esm', target: 'es2022', minify: true, sourcemap: false, logLevel: 'warning', loader: { '.py': 'text' } };
  const result = await esbuild.build({
    ...shared,
    entryPoints: { playground: path.join(SOURCE, 'index.js'), 'py.worker': path.join(SOURCE, 'runtime', 'py.worker.js') },
    outdir: DIST,
    splitting: true,
    chunkNames: 'chunks/[name]-[hash]',
    metafile: true,
    plugins: [compareStubs],
  });
  fs.copyFileSync(path.join(__dirname, 'playground', 'playground.css'), path.join(DIST, 'playground.css'));
  return result.metafile;
}

async function main() {
  const map = buildMap(REPO_ROOT);
  fs.writeFileSync(path.join(__dirname, 'playground-map.json'), `${JSON.stringify(map)}\n`, 'utf8');
  const metafile = await bundle();
  const sizes = Object.entries(metafile.outputs).map(([file, output]) => `${path.relative(__dirname, path.join(REPO_ROOT, file))} ${output.bytes}`);
  const browser = Object.values(map.lessons).filter(item => item.run === 'browser').length;
  console.log(`playground: ${Object.keys(map.lessons).length} lessons, ${browser} run in the browser`);
  console.log(sizes.join('\n'));
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { buildMap, bundle, lessonDirs, codeFiles, entryOf, LANGUAGES };
