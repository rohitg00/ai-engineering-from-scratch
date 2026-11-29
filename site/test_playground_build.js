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
  for (const rule of config.headers) {
    if (new RegExp(`^${rule.source}$`).test(new URL(url, 'https://site.test').pathname)) {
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

test('support files stay inside the code folder and leave out the tests', () => {
  for (const [lesson, item] of Object.entries(map.lessons)) {
    if (!item.support) continue;
    assert.equal(item.run, 'browser', lesson);
    for (const name of item.support) {
      assert.ok(!name.startsWith('tests/') && !name.split('/').includes('..'), `${lesson}: ${name}`);
      assert.ok(!item.files.some(file => file.name === name), `${lesson}: ${name} is listed twice`);
      assert.ok(fs.statSync(path.join(root, lesson, 'code', name)).isFile(), `${lesson}: ${name}`);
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
