const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const loader = require('./playground-loader');

const BROWSER = 'phases/01-math/08-optimization';
const LOCAL = 'phases/03-deep/01-torch';
const MAP = {
  version: 2,
  pyodide: 'https://cdn.jsdelivr.net/pyodide/v314.0.7/full/',
  pyodideVersion: '314.0.7',
  assets: {
    script: 'playground/dist/playground-AAAA1111.js',
    worker: 'playground/dist/py.worker-BBBB2222.js',
    style: 'playground/dist/playground-CCCC3333.css',
  },
  languages: { '.py': 'python', '.jl': 'julia' },
  lessons: {
    [BROWSER]: {
      entry: 'optimizers.py',
      files: [{ name: 'main.jl', size: 10 }, { name: 'optimizers.py', size: 20 }],
      run: 'browser',
      packages: ['numpy'],
      seconds: 2,
      support: ['data/points.json'],
    url: '',
      practice: [{ title: 'Momentum step', href: '/practice/momentum' }],
    },
    [LOCAL]: { entry: 'main.py', files: [{ name: 'main.py', size: 5 }], run: 'local', reason: 'packages', needs: ['torch'] },
  },
};

function element(tag) {
  return {
    tag,
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, fn) { if (type === 'load') Promise.resolve().then(fn); },
  };
}

function setup({ mapFailures = 0, files = {}, window = {} } = {}) {
  const calls = { fetch: [], imports: [], mounts: [], runtimes: [] };
  const added = [];
  let mapReads = 0;
  const bundle = {
    createRuntime(options) {
      const runtime = { options, warmed: 0, warm() { this.warmed += 1; } };
      calls.runtimes.push(runtime);
      return runtime;
    },
    mount(container, options) {
      const view = { container, options, statuses: [], destroyed: 0, status(event) { this.statuses.push(event); }, focus() {}, destroy() { this.destroyed += 1; } };
      calls.mounts.push(view);
      return view;
    },
  };
  const env = {
    window: Object.assign({
      localStorage: { name: 'storage' },
      AIFSContentSource: { isLocal: () => false, repoUrl: file => `https://raw.test/main/${file}`, rawRepoUrl: file => `https://raw.test/main/${file}` },
    }, window),
    document: { head: { appendChild(node) { added.push(node); return node; } }, createElement: element },
    base: 'https://site.test/playground-loader.js?v=0123456789abcdef',
    fetch(url, options) {
      calls.fetch.push({ url, options });
      if (url.endsWith('playground-map.json')) {
        mapReads += 1;
        if (mapReads <= mapFailures) return Promise.resolve({ ok: false, json: () => Promise.reject(new Error('no')) });
        return Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(JSON.stringify(MAP))) });
      }
      const body = files[url];
      return Promise.resolve(body === undefined ? { ok: false, text: () => Promise.resolve('') } : { ok: true, text: () => Promise.resolve(body) });
    },
    importModule(url) {
      calls.imports.push(url);
      return Promise.resolve(bundle);
    },
    setTimeout() {},
  };
  return { api: loader.create(env), calls, added, mapReads: () => mapReads };
}

const tick = () => new Promise(resolve => setImmediate(resolve));

test('lookup reads the map once and adds nothing to the page', async () => {
  const { api, calls, added } = setup();
  const [browser, local, missing] = await Promise.all([api.lookup(BROWSER), api.lookup(LOCAL), api.lookup('phases/9/none')]);
  assert.equal(browser.run, 'browser');
  assert.equal(local.reason, 'packages');
  assert.equal(missing, null);
  assert.equal(await api.lookup('constructor'), null);
  assert.deepEqual(calls.fetch.map(call => call.url), ['https://site.test/playground-map.json']);
  assert.deepEqual(added, []);
  assert.deepEqual(calls.imports, []);
});

test('a map that does not load gives null, and the next lookup tries again', async () => {
  const { api, mapReads } = setup({ mapFailures: 1 });
  assert.equal(await api.lookup(BROWSER), null);
  assert.equal((await api.lookup(BROWSER)).entry, 'optimizers.py');
  assert.equal(mapReads(), 2);
});

test('preload adds the module preload, the style preload and the Pyodide preconnect once', async () => {
  const { api, added, calls } = setup();
  api.preload();
  api.preload();
  await tick();
  assert.deepEqual(added.map(link => [link.rel, link.href, link.attributes]), [
    ['modulepreload', 'https://site.test/playground/dist/playground-AAAA1111.js', {}],
    ['preload', 'https://site.test/playground/dist/playground-CCCC3333.css', { as: 'style' }],
    ['preconnect', 'https://cdn.jsdelivr.net', { crossorigin: 'anonymous' }],
  ]);
  api.preload();
  await tick();
  assert.equal(added.length, 3);
  assert.deepEqual(calls.imports, []);
  assert.deepEqual(calls.runtimes, []);
});

test('open imports the bundle once, adds the style once and shares one runtime', async () => {
  const { api, calls, added } = setup();
  const first = await api.open({ id: 'dock' }, BROWSER, { title: 'Optimization' });
  const second = await api.open({ id: 'page' }, BROWSER, { layout: 'page' });
  assert.deepEqual(calls.imports, ['https://site.test/playground/dist/playground-AAAA1111.js']);
  assert.deepEqual(added.filter(link => link.rel === 'stylesheet').map(link => link.href), ['https://site.test/playground/dist/playground-CCCC3333.css']);
  assert.equal(calls.runtimes.length, 1);
  assert.deepEqual(Object.keys(calls.runtimes[0].options).sort(), ['onStatus', 'pyodideUrl', 'workerUrl']);
  assert.equal(calls.runtimes[0].options.workerUrl, 'https://site.test/playground/dist/py.worker-BBBB2222.js');
  assert.equal(calls.runtimes[0].options.pyodideUrl, MAP.pyodide);
  assert.equal(calls.runtimes[0].warmed, 2);
  assert.equal(first.options.runtime, second.options.runtime);
  assert.equal(first.options.layout, 'dock');
  assert.equal(second.options.layout, 'page');
  assert.deepEqual(first.container, { id: 'dock' });
});

test('the lesson object carries the title, files, run facts, command, branch source and practice links', async () => {
  const { api } = setup({ window: { __AIFS_SOURCE: { owner: 'learner', repo: 'aiefs-fork' }, __AIFS_REF: 'feat/run' } });
  const view = await api.open({}, BROWSER, { title: 'Optimization' });
  assert.deepEqual(view.options.lesson, {
    path: BROWSER,
    title: 'Optimization',
    files: [{ name: 'main.jl', language: 'julia' }, { name: 'optimizers.py', language: 'python' }],
    support: ['data/points.json'],
    url: '',
    entry: 'optimizers.py',
    run: { mode: 'browser', reason: '', packages: ['numpy'], seconds: 2, needs: [], jspi: false },
    command: 'python3 phases/01-math/08-optimization/code/optimizers.py',
    sourceUrl: 'https://github.com/learner/aiefs-fork/tree/feat%2Frun/phases/01-math/08-optimization/code',
  });
  assert.deepEqual(view.options.links, [{ label: 'Practice: Momentum step', href: '/practice/momentum' }]);
  assert.deepEqual(view.options.storage, { name: 'storage' });
  const untitled = await api.open({}, BROWSER, { storage: null });
  assert.equal(untitled.options.lesson.title, 'Optimization');
  assert.equal(untitled.options.storage, null);
});

test('a local-only lesson mounts without a runtime', async () => {
  const { api, calls } = setup();
  const view = await api.open({}, LOCAL);
  assert.equal(view.options.runtime, null);
  assert.equal(view.options.lesson.run.mode, 'local');
  assert.deepEqual(view.options.lesson.run.needs, ['torch']);
  assert.equal(calls.runtimes.length, 0);
  await assert.rejects(api.open({}, 'phases/9/none'), /no code to open/);
});

test('loadFile reads the local revision first, falls back to raw GitHub and reads each file once', async () => {
  const files = {
    [`https://raw.test/main/${BROWSER}/code/optimizers.py`]: 'print("hi")\n',
    [`https://raw.test/main/${BROWSER}/code/data/points.json`]: '[1, 2]',
  };
  const { api, calls } = setup({
    files,
    window: { AIFSContentSource: { isLocal: () => true, repoUrl: file => `../${file}`, rawRepoUrl: file => `https://raw.test/main/${file}` } },
  });
  const view = await api.open({}, BROWSER);
  assert.equal(await view.options.loadFile('optimizers.py'), 'print("hi")\n');
  assert.equal(await view.options.loadFile('optimizers.py'), 'print("hi")\n');
  assert.equal(await view.options.loadFile('data/points.json'), '[1, 2]');
  await assert.rejects(view.options.loadFile('missing.py'), /Could not load missing\.py\./);
  const reads = calls.fetch.filter(call => !call.url.endsWith('playground-map.json'));
  assert.deepEqual(reads.slice(0, 2).map(call => call.url), [`../${BROWSER}/code/optimizers.py`, `https://raw.test/main/${BROWSER}/code/optimizers.py`]);
  assert.equal(reads.filter(call => call.url.endsWith('optimizers.py')).length, 2);
  assert.deepEqual(reads[0].options, { cache: 'no-store' });
});

test('runtime status reaches every open view until the view is destroyed', async () => {
  const { api, calls } = setup();
  const view = await api.open({}, BROWSER);
  const onStatus = calls.runtimes[0].options.onStatus;
  onStatus({ phase: 'runtime' });
  assert.deepEqual(view.statuses, [{ phase: 'runtime' }]);
  view.destroy();
  onStatus({ phase: 'ready' });
  assert.equal(view.statuses.length, 1);
  assert.equal(calls.mounts[0].destroyed, 1);
});

test('the lesson title comes from the lesson heading, or from the folder name', async () => {
  const { api } = setup({ files: { [`https://raw.test/main/${BROWSER}/docs/en.md`]: '# Optimization: Gradient Descent\n\n> Hook\n' } });
  assert.equal(await api.lessonTitle(BROWSER), 'Optimization: Gradient Descent');
  assert.equal(await api.lessonTitle('phases/00-setup/04-apis-and-keys'), 'Apis And Keys');
});

test('the command matches the one the lesson page shows', () => {
  const html = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const source = html.match(/function repoRootCommand\(filename, path\) \{[\s\S]*?\n {6}\}/)[0];
  const context = vm.createContext({});
  vm.runInContext(source, context);
  const cases = [
    ['main.py', 'phases/a/b/code/main.py'],
    ['main.ts', 'phases/a/b/code/main.ts'],
    ['main.js', '/phases/a/b/code/main.js'],
    ['main.rs', 'phases/a/b/code/main.rs'],
    ['main.jl', 'phases/a/b/code/main.jl'],
    ['run.sh', 'phases/a/b/code/run.sh'],
    ['notes.txt', 'phases/a/b/code/notes.txt'],
    ["it's.py", "phases/a b/c/code/it's.py"],
  ];
  for (const [name, file] of cases) assert.equal(loader.repoRootCommand(name, file), context.repoRootCommand(name, file), name);
});

test('the reason for a local-only lesson is one plain sentence', () => {
  assert.equal(loader.reasonText({ run: 'local', reason: 'packages', needs: ['torch'] }), 'This lesson needs PyTorch, which is not available in the browser.');
  assert.equal(loader.reasonText({ run: 'local', reason: 'packages', needs: ['torch', 'torchvision'] }), 'This lesson needs PyTorch and torchvision, which are not available in the browser.');
  assert.equal(loader.reasonText({ run: 'local', reason: 'packages', needs: ['langchain_core', 'langchain_anthropic', 'langgraph', 'z3'] }), 'This lesson needs LangChain, LangGraph and Z3, which are not available in the browser.');
  assert.equal(loader.reasonText({ run: 'local', reason: 'something-new' }), 'This lesson has not been tested in the browser yet.');
  assert.equal(loader.reasonText({ run: 'browser' }), '');
  const reasons = ['packages', 'no-python', 'no-entry', 'error', 'network', 'async', 'threads', 'files', 'process', 'unverified'];
  for (const reason of reasons) {
    const text = loader.reasonText({ run: 'local', reason, needs: ['numpy'] });
    assert.match(text, /^This lesson [^—–!]+\.$/, reason);
    assert.equal(text.split('. ').length, 1, reason);
  }
});
