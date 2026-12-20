const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const playground = require('./build-playground');
const { versionHtml } = require('./version-assets');
const config = require('../vercel.json');
const compat = require('../scripts/playground/compat.json');

const root = path.resolve(__dirname, '..');
const { map, warnings } = playground.buildMap(root, { practice: {} });
let esbuildMissing = false;
try {
  require.resolve('esbuild');
} catch (_) {
  esbuildMissing = 'esbuild is not installed';
}

function tempSite(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-playground-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function filesUnder(dir, prefix = '') {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap(entry => {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? filesUnder(dir, name) : [name];
  }).sort();
}

function responseHeaders(url) {
  const headers = {};
  const target = new URL(url, 'https://site.test');
  const applies = rule => (rule.has || []).every(condition => condition.type === 'query' && target.searchParams.has(condition.key)
    && new RegExp(`^(?:${condition.value})$`).test(target.searchParams.get(condition.key)));
  for (const rule of config.headers) {
    if (new RegExp(`^${rule.source}$`).test(target.pathname) && applies(rule)) {
      for (const header of rule.headers) headers[header.key.toLowerCase()] = header.value;
    }
  }
  return headers;
}

test('the browser runs exactly the lessons that compat.json verified', () => {
  const verified = Object.entries(compat.lessons)
    .filter(([lesson, entry]) => entry.status === 'ok' && entry.entry && fs.existsSync(path.join(root, lesson, 'code', entry.entry)))
    .map(([lesson]) => lesson)
    .sort();
  const browser = Object.keys(map.lessons).filter(lesson => map.lessons[lesson].run === 'browser').sort();
  assert.deepEqual(browser, verified);
  assert.deepEqual(warnings, [], 'compat.json and the lesson folders disagree');
});

test('every lesson with code lists its files with sizes, and a local lesson says why', () => {
  for (const lesson of playground.lessonDirs(root)) {
    const item = map.lessons[lesson];
    if (!playground.codeFiles(root, lesson).length) {
      assert.equal(item, undefined, lesson);
      continue;
    }
    for (const file of item.files) assert.equal(file.size, fs.statSync(path.join(root, lesson, 'code', file.name)).size, `${lesson}/${file.name}`);
    if (item.entry) assert.ok(item.files.some(file => file.name === item.entry), lesson);
    if (item.run === 'browser') {
      assert.ok(item.entry.endsWith('.py'), lesson);
      assert.equal(item.reason, undefined, lesson);
    } else {
      assert.equal(item.run, 'local', lesson);
      assert.match(item.reason, /^[a-z-]+$/, lesson);
    }
  }
});

function writeTree(t, tree) {
  const dir = tempSite(t);
  for (const [name, text] of Object.entries(tree)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

const LESSON_TREE = {
  'phases/01-p/01-a/docs/en.md': '# A\n',
  'phases/01-p/01-a/code/main.py': 'import os\nHELPER = os.path.join("..", "..", "02-b", "code")\nNOT_LESSONS = ["01-a", "04-none", "x02-b", "02-bb", "07-other-phase"]\n',
  'phases/01-p/01-a/code/helper.py': 'VALUE = 1\n',
  'phases/01-p/01-a/code/main.ts': 'console.log(1);\n',
  'phases/01-p/01-a/code/data/points.json': '[1, 2]\n',
  'phases/01-p/01-a/code/data/deep/blob.o': Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0xff]),
  'phases/01-p/01-a/code/tests/test_main.py': 'import unittest\n',
  'phases/01-p/01-a/code/data/tests/kept.txt': 'only the top-level tests folder is left out\n',
  'phases/01-p/01-a/code/__pycache__/main.cpython-313.pyc': 'x',
  'phases/01-p/01-a/code/.hidden': 'x',
  'phases/01-p/01-a/outputs/report.json': '{}\n',
  'phases/01-p/01-a/outputs/nested/notes.md': '# notes\n',
  'phases/01-p/02-b/docs/en.md': '# B\n',
  'phases/01-p/02-b/code/main.py': 'TAXONOMY = HERE.parent.parent / "03-c" / "outputs" / "taxonomy.json"\n',
  'phases/01-p/02-b/code/tests/test_main.py': 'import unittest\n',
  'phases/01-p/02-b/outputs/b.json': '{}\n',
  'phases/01-p/03-c/docs/en.md': '# C\n',
  'phases/01-p/03-c/code/main.ts': 'console.log("01-a");\n',
  'phases/01-p/03-c/outputs/taxonomy.json': '{"fixtures": []}\n',
  'phases/01-p/04-d/docs/en.md': '# D\n',
  'phases/01-p/04-d/code/main.py': 'print("no other lesson is named here")\n',
  'phases/01-p/05-no-docs/code/main.py': 'print("not a lesson folder")\n',
  'phases/02-q/07-other-phase/docs/en.md': '# Other\n',
  'phases/02-q/07-other-phase/code/main.py': 'print("02-b is a folder in another phase")\n',
};

test('runFiles sends subfolders, the own outputs and every sibling lesson the Python names, also through a sibling', t => {
  const dir = writeTree(t, LESSON_TREE);
  const run = playground.runFiles(dir, 'phases/01-p/01-a');
  assert.deepEqual(run.files.map(file => file.name), ['helper.py', 'main.py', 'main.ts']);
  assert.deepEqual(run.support, [
    '../../02-b/code/main.py',
    '../../02-b/outputs/b.json',
    '../../03-c/code/main.ts',
    '../../03-c/outputs/taxonomy.json',
    '../outputs/nested/notes.md',
    '../outputs/report.json',
    'data/deep/blob.o',
    'data/points.json',
    'data/tests/kept.txt',
  ]);
  assert.deepEqual(run.siblings, ['02-b', '03-c']);
  assert.equal(run.over, '');
  assert.equal(run.bytes, run.support.reduce((sum, name) => sum + fs.statSync(path.join(dir, 'phases/01-p/01-a/code', name)).size, 0));
  const other = playground.runFiles(dir, 'phases/02-q/07-other-phase');
  assert.deepEqual([other.support, other.siblings], [[], []]);
  assert.deepEqual(playground.runFiles(dir, 'phases/01-p/03-c').support, ['../outputs/taxonomy.json']);
});

test('runFiles gives everything or nothing, and says which limit a lesson is over', t => {
  const dir = writeTree(t, LESSON_TREE);
  const lesson = 'phases/01-p/01-a';
  const all = playground.runFiles(dir, lesson);
  const limits = playground.RUN_LIMITS;
  assert.deepEqual(playground.RUN_LIMITS, { fileBytes: 1_000_000, totalBytes: 3_000_000, files: 150 });
  assert.deepEqual(playground.runFiles(dir, lesson, { ...limits, files: all.support.length }).support, all.support);
  const count = playground.runFiles(dir, lesson, { ...limits, files: 8 });
  assert.deepEqual([count.support, count.over], [[], '9 files, over the limit of 8']);
  const bytes = playground.runFiles(dir, lesson, { ...limits, totalBytes: all.bytes - 1 });
  assert.deepEqual([bytes.support, bytes.over], [[], `${all.bytes} bytes of files, over the limit of ${all.bytes - 1}`]);
  const size = Buffer.byteLength(LESSON_TREE['phases/01-p/02-b/code/main.py']);
  const file = playground.runFiles(dir, lesson, { ...limits, fileBytes: size - 1 });
  assert.deepEqual([file.support, file.over], [[], `../../02-b/code/main.py has ${size} bytes, over the limit of ${size - 1} for one file`]);
});

test('the map gives a lesson its support list only when compat.json verified that exact list', t => {
  const dir = writeTree(t, LESSON_TREE);
  const support = playground.runFiles(dir, 'phases/01-p/01-a').support;
  const write = lessons => {
    fs.mkdirSync(path.join(dir, 'scripts', 'playground'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'scripts', 'playground', 'compat.json'), JSON.stringify({ lessons }));
  };
  write({ 'phases/01-p/01-a': { entry: 'main.py', status: 'ok', supportHash: playground.supportHash(support) }, 'phases/01-p/04-d': { entry: 'main.py', status: 'ok' } });
  const current = playground.buildMap(dir, { practice: {} });
  assert.deepEqual(current.warnings, []);
  assert.equal(current.map.lessons['phases/01-p/01-a'].run, 'browser');
  assert.deepEqual(current.map.lessons['phases/01-p/01-a'].support, support);
  assert.equal(current.map.lessons['phases/01-p/04-d'].support, undefined);
  fs.writeFileSync(path.join(dir, 'phases/01-p/02-b/outputs/new.json'), '{}');
  const stale = playground.buildMap(dir, { practice: {} });
  assert.deepEqual([stale.map.lessons['phases/01-p/01-a'].run, stale.map.lessons['phases/01-p/01-a'].reason, stale.map.lessons['phases/01-p/01-a'].support], ['local', 'unverified', undefined]);
  assert.deepEqual(stale.warnings, ['phases/01-p/01-a: the files a run receives changed after scripts/playground/compat.json was written']);
  fs.writeFileSync(path.join(dir, 'phases/01-p/04-d/code/big.bin'), Buffer.alloc(playground.RUN_LIMITS.fileBytes + 1));
  const large = playground.buildMap(dir, { practice: {} });
  assert.deepEqual([large.map.lessons['phases/01-p/04-d'].run, large.map.lessons['phases/01-p/04-d'].reason], ['local', 'large']);
  assert.match(large.warnings.join('\n'), /phases\/01-p\/04-d: big\.bin has 1000001 bytes, over the limit of 1000000 for one file/);
});

test('every support path in the map is a file in the repository under the lesson phase', () => {
  let tracked = null;
  try {
    tracked = new Set(require('node:child_process').execFileSync('git', ['ls-files', '-z', 'phases'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0'));
  } catch (_) {
    tracked = null;
  }
  for (const [lesson, item] of Object.entries(map.lessons)) {
    if (!item.support) continue;
    assert.equal(item.run, 'browser', lesson);
    const phase = lesson.split('/').slice(0, 2).join('/');
    for (const name of item.support) {
      const file = path.posix.normalize(`${lesson}/code/${name}`);
      assert.ok(file.startsWith(`${phase}/`), `${lesson}: ${name}`);
      assert.ok(!file.startsWith(`${lesson}/code/tests/`), `${lesson}: ${name}`);
      assert.match(file.slice(phase.length + 1), /^[^/]+\/(?:code|outputs)\//, `${lesson}: ${name}`);
      assert.ok(!item.files.some(entry => entry.name === name), `${lesson}: ${name} is listed twice`);
      assert.ok(fs.statSync(path.join(root, file)).isFile(), `${lesson}: ${name}`);
      if (tracked) assert.ok(tracked.has(file), `${lesson}: ${name} is not committed`);
    }
  }
});

test('practice problems become links on the lesson they come from', () => {
  const lesson = Object.keys(map.lessons)[0];
  const practice = { [lesson]: [{ id: 'momentum', title: 'Momentum step', href: '/practice/momentum', difficulty: 'easy' }] };
  const built = playground.buildMap(root, { practice }).map;
  assert.deepEqual(built.lessons[lesson].practice, [{ title: 'Momentum step', href: '/practice/momentum' }]);
  assert.equal(map.lessons[lesson].practice, undefined);
});

test('the esbuild options sit in one object and name every output by its hash', () => {
  const options = playground.ESBUILD_OPTIONS;
  assert.equal(options.entryNames, '[name]-[hash]');
  assert.equal(options.chunkNames, 'chunks/[name]-[hash]');
  assert.equal(options.assetNames, 'assets/[name]-[hash]');
  assert.equal(options.format, 'esm');
  assert.equal(options.splitting, true);
  assert.equal(typeof options.alias, 'object');
});

test('the bundle gets hashed names that the map points to, and two builds give the same bytes', { skip: esbuildMissing }, t => {
  const first = tempSite(t);
  const second = tempSite(t);
  const log = [];
  const result = playground.writePlayground({ siteDir: first, practice: {}, log: line => log.push(line) });
  playground.writePlayground({ siteDir: second, practice: {}, log: () => {} });
  const written = JSON.parse(fs.readFileSync(path.join(first, playground.MAP_FILE), 'utf8'));
  assert.equal(written.version, 2);
  assert.match(written.assets.script, /^playground\/dist\/playground-[A-Z0-9]{8}\.js$/);
  assert.match(written.assets.worker, /^playground\/dist\/py\.worker-[A-Z0-9]{8}\.js$/);
  assert.match(written.assets.style, /^playground\/dist\/playground-[A-Z0-9]{8}\.css$/);
  for (const url of Object.values(written.assets)) assert.ok(fs.existsSync(path.join(first, url)), url);
  assert.equal(result.browser, Object.values(written.lessons).filter(item => item.run === 'browser').length);
  assert.equal(fs.readFileSync(path.join(first, playground.MAP_FILE), 'utf8'), fs.readFileSync(path.join(second, playground.MAP_FILE), 'utf8'));
  const dist = path.join(first, playground.DIST);
  assert.deepEqual(filesUnder(dist), filesUnder(path.join(second, playground.DIST)));
  for (const name of filesUnder(dist)) {
    assert.match(name, /-[A-Z0-9]{8}\.(?:js|css)$/, name);
    assert.ok(fs.readFileSync(path.join(dist, name)).equals(fs.readFileSync(path.join(second, playground.DIST, name))), name);
  }
  assert.ok(log.some(line => /run in the browser$/.test(line)));
  assert.ok(log.some(line => /^playground: main chunk [\d.]+ KB gzip of a 250 KB budget/.test(line)));
  assert.ok(log.some(line => /^playground: playground\/dist\/py\.worker-[A-Z0-9]{8}\.js [\d.]+ KB, [\d.]+ KB gzip$/.test(line)));
  const licenses = fs.readFileSync(path.join(first, playground.LICENSES_FILE), 'utf8');
  assert.equal(licenses, fs.readFileSync(path.join(second, playground.LICENSES_FILE), 'utf8'));
  assert.ok(result.packages.length > 10);
  for (const item of result.packages) {
    assert.ok(licenses.includes(`${item.id} (${item.license})`), item.id);
    for (const text of item.texts) assert.ok(text.length > 100 && licenses.includes(text), item.id);
  }
  for (const name of ['@codemirror/state', '@pierre/diffs', 'diff']) assert.ok(result.packages.some(item => item.id.startsWith(`${name}@`)), name);
  for (const name of filesUnder(dist).filter(file => file.endsWith('.js'))) {
    assert.ok(fs.readFileSync(path.join(dist, name), 'utf8').startsWith(`/*! Bundled third-party code and its licenses: /${playground.LICENSES_FILE} */`), name);
  }
});

test('a main chunk over the budget stops the build and leaves no map behind', { skip: esbuildMissing }, t => {
  const site = tempSite(t);
  fs.writeFileSync(path.join(site, playground.MAP_FILE), '{}');
  assert.throws(() => playground.writePlayground({ siteDir: site, practice: {}, budgetKb: 0.5, log: () => {} }), /over the 0\.5 KB budget/);
  assert.equal(fs.existsSync(path.join(site, playground.MAP_FILE)), false);
});

test('the budget compares the gzip size of the main chunk with the limit', () => {
  const report = { main: { gzip: 300 * 1024, files: [] } };
  assert.throws(() => playground.checkBudget(report), /300\.0 KB gzip, over the 250 KB budget/);
  assert.doesNotThrow(() => playground.checkBudget(report, 400));
  assert.throws(() => playground.checkBudget(report, 0), /positive number/);
  assert.throws(() => playground.checkBudget(report, Number('abc')), /positive number/);
  assert.equal(playground.budgetFrom(['--budget-kb=120']), 120);
  assert.equal(playground.budgetFrom([]), playground.BUDGET_KB);
  assert.equal(playground.BUDGET_KB, 250);
});

test('the main chunk counts the chunks that the entry imports at load, not the lazy ones', t => {
  const site = tempSite(t);
  const dist = path.join(site, 'playground', 'dist');
  fs.mkdirSync(path.join(dist, 'chunks'), { recursive: true });
  const write = (name, bytes) => {
    fs.writeFileSync(path.join(dist, name), 'x'.repeat(bytes));
    return path.join(dist, name);
  };
  const script = write('playground-AAAAAAAA.js', 100);
  const shared = write('chunks/shared-BBBBBBBB.js', 200);
  const lazy = write('chunks/diff-CCCCCCCC.js', 5000);
  const worker = write('py.worker-DDDDDDDD.js', 300);
  const style = write('playground-EEEEEEEE.css', 50);
  const report = playground.sizeReport({
    outputs: {
      [script]: { entryPoint: 'site/playground/src/index.js', imports: [{ path: shared, kind: 'import-statement' }, { path: lazy, kind: 'dynamic-import' }] },
      [shared]: { imports: [] },
      [lazy]: { imports: [{ path: shared, kind: 'import-statement' }] },
      [worker]: { entryPoint: 'site/playground/src/runtime/py.worker.js', imports: [{ path: shared, kind: 'import-statement' }] },
      [style]: { entryPoint: 'site/playground/playground.css', imports: [] },
    },
  }, site);
  assert.deepEqual(report.assets, { script: 'playground/dist/playground-AAAAAAAA.js', worker: 'playground/dist/py.worker-DDDDDDDD.js', style: 'playground/dist/playground-EEEEEEEE.css' });
  assert.deepEqual(report.main.files, ['playground/dist/playground-AAAAAAAA.js', 'playground/dist/chunks/shared-BBBBBBBB.js']);
  assert.equal(report.main.bytes, 300);
  assert.equal(report.outputs.length, 5);
});

test('a CSS import in the UI source stops the build with a clear message', t => {
  const site = tempSite(t);
  const dist = path.join(site, 'playground', 'dist');
  fs.mkdirSync(dist, { recursive: true });
  const outputs = {};
  for (const [name, entryPoint] of [['playground-A.js', 'site/playground/src/index.js'], ['py.worker-B.js', 'site/playground/src/runtime/py.worker.js'], ['playground-C.css', 'site/playground/playground.css']]) {
    fs.writeFileSync(path.join(dist, name), 'x');
    outputs[path.join(dist, name)] = { entryPoint, imports: [] };
  }
  outputs[path.join(dist, 'playground-A.js')].cssBundle = 'playground-A.css';
  assert.throws(() => playground.sizeReport({ outputs }, site), /Put the styles in site\/playground\/playground\.css/);
});

test('hashed bundle files are cached for a year while the map and the loader revalidate', () => {
  for (const url of ['/playground/dist/playground-G5DDRZME.js', '/playground/dist/py.worker-D6E3FMNI.js', '/playground/dist/chunks/diff-AAAAAAAA.js', '/playground/dist/playground-BML3EHFF.css']) {
    assert.equal(responseHeaders(url)['cache-control'], 'public, max-age=31536000, immutable', url);
  }
  assert.equal(responseHeaders('/playground-map.json')['cache-control'], 'public, max-age=0, must-revalidate');
  assert.equal(responseHeaders('/playground-map.json')['x-robots-tag'], 'noindex');
  assert.equal(responseHeaders('/playground-licenses.txt')['cache-control'], 'public, max-age=0, must-revalidate');
  assert.equal(responseHeaders('/playground-loader.js?v=0123456789abcdef')['cache-control'], 'public, max-age=0, must-revalidate');
  for (const url of ['/playground', '/playground.html']) assert.equal(responseHeaders(url)['x-robots-tag'], 'noindex', url);
  assert.ok(config.rewrites.some(rule => rule.source === '/playground' && rule.destination === '/playground.html'));
  assert.ok(config.buildCommand.length <= 256);
  assert.equal(config.buildCommand.includes('build-playground'), false);
});

test('a page that links a bundle file by its path stops the deploy pass', () => {
  assert.throws(() => versionHtml('<script type="module" src="playground/dist/playground.js"></script>', __dirname), /playground-loader\.js/);
  assert.throws(() => versionHtml('<link rel="stylesheet" href="/playground/dist/playground.css">', __dirname), /new name on every build/);
});

test('the site build writes the playground, and llms.txt states the counts from the map', t => {
  assert.match(fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8'), /writePlayground\(\{ siteDir: __dirname, practice: practice\.map\.lessons, optional: true/);
  const llms = path.join(__dirname, 'llms.txt');
  const mapFile = path.join(__dirname, playground.MAP_FILE);
  if (!fs.existsSync(llms) || !fs.existsSync(mapFile)) {
    t.skip('run node site/build.js first');
    return;
  }
  const built = JSON.parse(fs.readFileSync(mapFile, 'utf8'));
  const browser = Object.values(built.lessons).filter(item => item.run === 'browser').length;
  assert.ok(fs.readFileSync(llms, 'utf8').includes(`${browser} of the ${Object.keys(built.lessons).length} lessons with code run their Python in the browser`));
  const sitemap = path.join(__dirname, 'sitemap.xml');
  if (fs.existsSync(sitemap)) assert.doesNotMatch(fs.readFileSync(sitemap, 'utf8'), /playground/);
});
