#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { PYODIDE_BASE, PYODIDE_VERSION, buildPractice, practiceMap } = require('./build-practice');

const REPO_ROOT = path.resolve(__dirname, '..');
const PLAYGROUND = path.join(__dirname, 'playground');
const DIST = 'playground/dist';
const MAP_FILE = 'playground-map.json';
const COMPAT = path.join('scripts', 'playground', 'compat.json');
const BUDGET_KB = 250;
const SUPPORT_LIMIT = 2_000_000;
const LANGUAGES = { '.py': 'python', '.ts': 'typescript', '.js': 'javascript', '.rs': 'rust', '.jl': 'julia', '.go': 'go', '.sh': 'shell', '.c': 'c', '.cpp': 'cpp', '.java': 'java' };
const ENTRIES = [
  { asset: 'script', in: path.join(PLAYGROUND, 'src', 'index.js'), out: 'playground', ext: '.js' },
  { asset: 'worker', in: path.join(PLAYGROUND, 'src', 'runtime', 'py.worker.js'), out: 'py.worker', ext: '.js' },
  { asset: 'style', in: path.join(PLAYGROUND, 'playground.css'), out: 'playground', ext: '.css' },
];

const COMPARE_STUBS = path.join(PLAYGROUND, 'src', 'ui', 'compare');
const UNBUNDLED = path.join(COMPARE_STUBS, 'unbundled.js');
const COMPARE_ALIAS = {
  'shiki/langs': path.join(COMPARE_STUBS, 'langs.js'),
  'shiki/wasm': UNBUNDLED,
  'shiki/engine/oniguruma': UNBUNDLED,
  '@pierre/highlights': UNBUNDLED,
  '@pierre/highlights/themes/loader': UNBUNDLED,
  '@pierre/theming/themes': UNBUNDLED,
  '@pierre/patches': UNBUNDLED,
};

const ESBUILD_OPTIONS = {
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  splitting: true,
  minify: true,
  sourcemap: false,
  logLevel: 'warning',
  loader: { '.py': 'text' },
  alias: COMPARE_ALIAS,
  entryNames: '[name]-[hash]',
  chunkNames: 'chunks/[name]-[hash]',
  assetNames: 'assets/[name]-[hash]',
  metafile: true,
};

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
    .map(entry => ({ name: entry.name, size: fs.statSync(path.join(dir, entry.name)).size }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function supportFiles(root, lesson, files) {
  const dir = path.join(root, lesson, 'code');
  const shown = new Set(files.map(file => file.name));
  const found = [];
  const walk = relative => {
    for (const entry of fs.readdirSync(path.join(dir, relative), { withFileTypes: true })) {
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.name.startsWith('.') || entry.name === '__pycache__' || name === 'tests') continue;
      if (entry.isDirectory()) walk(name);
      else if (entry.isFile() && !shown.has(name) && fs.statSync(path.join(dir, name)).size <= SUPPORT_LIMIT) found.push(name);
    }
  };
  walk('');
  return found.sort();
}

function entryOf(files) {
  const python = files.map(file => file.name).filter(name => name.endsWith('.py'));
  if (python.includes('main.py')) return 'main.py';
  return python.length === 1 ? python[0] : '';
}

function readCompat(root) {
  const file = path.join(root, COMPAT);
  let compat;
  try {
    compat = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${COMPAT}: ${error.message}`);
  }
  if (!compat || typeof compat.lessons !== 'object') throw new Error(`${COMPAT} has no lessons object`);
  return compat;
}

function practiceLinks(problems) {
  return (problems || []).map(problem => ({ title: problem.title, href: problem.href }));
}

function buildMap(root = REPO_ROOT, { practice = {} } = {}) {
  const compat = readCompat(root);
  const lessons = {};
  const warnings = [];
  const dirs = lessonDirs(root);
  for (const lesson of dirs) {
    const files = codeFiles(root, lesson);
    if (!files.length) continue;
    const known = Object.prototype.hasOwnProperty.call(compat.lessons, lesson) ? compat.lessons[lesson] : {};
    const names = files.map(file => file.name);
    let entry = known.entry || entryOf(files);
    if (entry && !names.includes(entry)) {
      warnings.push(`${lesson}: entry ${entry} is not a top-level code file`);
      entry = '';
    }
    const item = { entry, files };
    if (known.status === 'ok' && entry) {
      item.run = 'browser';
      if (known.packages && known.packages.length) item.packages = known.packages;
      if (known.seconds) item.seconds = known.seconds;
      if (known.jspi) item.jspi = true;
      const support = supportFiles(root, lesson, files);
      if (support.length) item.support = support;
    } else {
      item.run = 'local';
      item.reason = known.status === 'ok' ? 'unverified' : known.reason || (entry ? 'unverified' : names.some(name => name.endsWith('.py')) ? 'no-entry' : 'no-python');
      if (known.needs && known.needs.length) item.needs = known.needs;
    }
    const links = practiceLinks(practice[lesson]);
    if (links.length) item.practice = links;
    lessons[lesson] = item;
  }
  const listed = new Set(dirs);
  for (const lesson of Object.keys(compat.lessons)) {
    if (!listed.has(lesson)) warnings.push(`${lesson}: listed in ${COMPAT} but has no docs/en.md`);
  }
  return {
    map: { version: 2, pyodide: PYODIDE_BASE, pyodideVersion: PYODIDE_VERSION, assets: null, languages: LANGUAGES, lessons },
    warnings,
  };
}

function loadEsbuild() {
  try {
    return require('esbuild');
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') return null;
    throw error;
  }
}

function bundle(esbuild, siteDir) {
  return esbuild.buildSync({
    ...ESBUILD_OPTIONS,
    absWorkingDir: REPO_ROOT,
    entryPoints: ENTRIES.map(entry => ({ in: entry.in, out: entry.out })),
    outdir: path.join(siteDir, DIST),
  }).metafile;
}

function sizeOf(file) {
  const bytes = fs.readFileSync(file);
  return { bytes: bytes.length, gzip: zlib.gzipSync(bytes, { level: 9 }).length };
}

function sizeReport(metafile, siteDir) {
  const outputs = new Map();
  for (const [key, output] of Object.entries(metafile.outputs)) {
    if (!/\.(?:js|css)$/.test(key)) continue;
    const file = path.resolve(REPO_ROOT, key);
    outputs.set(file, {
      file,
      url: path.relative(siteDir, file).split(path.sep).join('/'),
      entry: output.entryPoint ? path.resolve(REPO_ROOT, output.entryPoint) : '',
      imports: (output.imports || []).filter(item => item.kind === 'import-statement' && !item.external).map(item => path.resolve(REPO_ROOT, item.path)),
      cssBundle: output.cssBundle || '',
      ...sizeOf(file),
    });
  }
  const assets = {};
  for (const entry of ENTRIES) {
    const output = Array.from(outputs.values()).find(item => item.entry === entry.in && item.file.endsWith(entry.ext));
    if (!output) throw new Error(`The playground build wrote no output for ${path.relative(REPO_ROOT, entry.in)}`);
    assets[entry.asset] = output;
  }
  if (assets.script.cssBundle) {
    throw new Error('site/playground/src imports CSS. Put the styles in site/playground/playground.css so the loader can add them.');
  }
  const main = [];
  const visit = file => {
    if (main.includes(file) || !outputs.has(file)) return;
    main.push(file);
    outputs.get(file).imports.forEach(visit);
  };
  visit(assets.script.file);
  return {
    outputs: Array.from(outputs.values()).sort((a, b) => (a.url < b.url ? -1 : 1)),
    assets: Object.fromEntries(Object.entries(assets).map(([name, output]) => [name, output.url])),
    main: {
      files: main.map(file => outputs.get(file).url),
      bytes: main.reduce((sum, file) => sum + outputs.get(file).bytes, 0),
      gzip: main.reduce((sum, file) => sum + outputs.get(file).gzip, 0),
    },
  };
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function reportLines(report, budgetKb) {
  return report.outputs.map(output => `${output.url} ${kb(output.bytes)}, ${kb(output.gzip)} gzip`)
    .concat(`main chunk ${kb(report.main.gzip)} gzip of a ${budgetKb} KB budget (${report.main.files.join(', ')})`);
}

function checkBudget(report, budgetKb = BUDGET_KB) {
  if (!(budgetKb > 0)) throw new Error(`The playground budget must be a positive number of KB, not ${budgetKb}`);
  if (report.main.gzip > budgetKb * 1024) {
    throw new Error(`The playground main chunk is ${kb(report.main.gzip)} gzip, over the ${budgetKb} KB budget. Move code behind a dynamic import() or raise --budget-kb.`);
  }
}

function writePlayground({ root = REPO_ROOT, siteDir = __dirname, practice = null, budgetKb = BUDGET_KB, optional = false, log = console.log } = {}) {
  const { map, warnings } = buildMap(root, { practice: practice || readPractice(root, siteDir) });
  const counts = { lessons: Object.keys(map.lessons).length, browser: Object.values(map.lessons).filter(item => item.run === 'browser').length };
  const mapFile = path.join(siteDir, MAP_FILE);
  fs.rmSync(mapFile, { force: true });
  fs.rmSync(path.join(siteDir, DIST), { recursive: true, force: true });
  log(`playground: ${counts.lessons} lessons with code, ${counts.browser} run in the browser`);
  for (const warning of warnings) log(`playground: warning: ${warning}`);
  const esbuild = loadEsbuild();
  if (!esbuild) {
    if (!optional) throw new Error('esbuild is not installed. Run npm install --no-audit --no-fund first.');
    log('playground: skipped the bundle and the map because esbuild is not installed');
    return { ...counts, skipped: true, map, warnings };
  }
  const report = sizeReport(bundle(esbuild, siteDir), siteDir);
  for (const line of reportLines(report, budgetKb)) log(`playground: ${line}`);
  checkBudget(report, budgetKb);
  map.assets = report.assets;
  fs.writeFileSync(mapFile, `${JSON.stringify(map)}\n`, 'utf8');
  return { ...counts, skipped: false, map, report, warnings };
}

function readPractice(root, siteDir) {
  const file = path.join(siteDir, 'practice-map.json');
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8')).lessons || {};
  return practiceMap(buildPractice({ root, siteDir })).lessons;
}

function budgetFrom(argv) {
  const flag = argv.find(arg => arg.startsWith('--budget-kb='));
  return flag ? Number(flag.slice('--budget-kb='.length)) : BUDGET_KB;
}

if (require.main === module) {
  try {
    writePlayground({ budgetKb: budgetFrom(process.argv.slice(2)) });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = {
  ESBUILD_OPTIONS,
  BUDGET_KB,
  LANGUAGES,
  DIST,
  MAP_FILE,
  buildMap,
  bundle,
  budgetFrom,
  checkBudget,
  codeFiles,
  entryOf,
  lessonDirs,
  reportLines,
  sizeReport,
  supportFiles,
  writePlayground,
};
