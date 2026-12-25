const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const lessonApi = require('../api/lesson');

const lesson = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
const page = fs.readFileSync(path.join(__dirname, 'playground.html'), 'utf8');
const style = lesson.slice(lesson.indexOf('<style>'), lesson.indexOf('</style>'));

function cssRule(selector) {
  const start = style.indexOf(`${selector} {`);
  assert.ok(start >= 0, selector);
  return style.slice(start, style.indexOf('}', start));
}

test('the lesson page loads the loader and no playground asset at start', () => {
  assert.match(lesson, /<script src="playground-loader\.js\?v=[0-9a-z]+"><\/script>/);
  assert.ok(lesson.indexOf('playground-loader.js') < lesson.indexOf('<script id="learningPathProgressRuntime">'));
  assert.doesNotMatch(lesson, /playground\/dist|playground-map\.json|modulepreload|pyodide/i);
  assert.equal(lesson.match(/preloadPlayground/g).length, 4);
  assert.match(lesson, /button\.addEventListener\('pointerenter', preloadPlayground\);/);
  assert.match(lesson, /button\.addEventListener\('focus', preloadPlayground\);/);
});

test('a browser lesson gets Run in browser beside Open file and Copy command, and a local one a reason', () => {
  assert.match(lesson, /data-playground-open>Run in browser<\/button>/);
  assert.match(lesson, /renderCodeFiles\(codeEl, playgroundCodeFiles\(item\)\)/);
  assert.match(lesson, /setLessonActionRun\(panel, playgroundCodeFiles\(item\)\)/);
  assert.match(lesson, />Open file<\/a>/);
  assert.match(lesson, /code-card-copy" data-command=/);
  assert.match(lesson, /reason\.textContent = item\.run === 'browser' \? PLAYGROUND_NEEDS_UPDATE : window\.AIFSPlayground\.reasonText\(item\);/);
  assert.match(lesson, /subtitle\.textContent = 'Runs in your browser with nothing to install\./);
  assert.match(lesson, /class="btn btn-primary" type="button" data-playground-open/);
});

test('the dock has a close control, Escape, focus return, a full screen link and the URL state', () => {
  for (const hook of [
    "dock.setAttribute('aria-label', 'Playground')",
    'data-playground-close>Close</button>',
    'href="playground?path=\' + encodeURIComponent(lessonPath) + \'">Open full screen</a>',
    "if (e.key !== 'Escape' || e.defaultPrevented) return;",
    "url.searchParams.set('playground', '1')",
    "url.searchParams.delete('playground')",
    "params.get('playground') === '1'",
    'trigger.focus({ preventScroll: true })',
    'playground.body.focus({ preventScroll: true })',
    'keepPlaygroundAnchor(anchor)',
    'window.AIFSWalkthrough.pauseSplit(open)',
    "dock.addEventListener('playground:run', recordPlaygroundRun)",
  ]) assert.ok(lesson.includes(hook), hook);
});

test('a browser run with exit code 0 marks Run through the progress API and the learner can unmark it', () => {
  assert.match(lesson, /detail\.exitCode !== 0/);
  assert.match(lesson, /window\.AIFSProgress\.setCheckpoint\(lessonPath, 'ran', true, 'browser'\);/);
  assert.match(lesson, /'Ran in the browser\. Select to unmark\.'/);
  assert.match(lesson, /var ranInBrowser = !!checkpoints\.ranAt && !!progress\.checkpointSources && progress\.checkpointSources\.ran === 'browser';/);
  assert.match(lesson, /window\.AIFSProgress\.toggleCheckpoint\(lessonPath, button\.getAttribute\('data-checkpoint'\)\)/);
});

test('the dock is a column on wide screens, a bottom sheet below 1280 px and full screen on phones and short screens', () => {
  const sheet = Number(style.match(/--pg-sheet-h: clamp\((\d+)px, 70vh/)[1]);
  const column = Number(style.match(/--pg-dock-w: clamp\((\d+)px, 36vw, (\d+)px\)/)[1]);
  const bar = Number(cssRule('.lesson-playground-bar').match(/min-height: (\d+)px/)[1]);
  assert.ok(sheet - bar >= 420, 'the Playground needs 420 px of height');
  assert.ok(column >= 360 && Number(style.match(/--pg-dock-w: clamp\(\d+px, 36vw, (\d+)px\)/)[1]) <= 1100);
  const wide = style.slice(style.indexOf('@media (min-width: 1280px) {\n      .lesson-playground {'));
  assert.match(wide, /width: var\(--pg-dock-w\);/);
  assert.match(wide, /body\.lesson-pg-open \.toc-sidebar \{ display: none; \}/);
  assert.match(wide, /body\.lesson-pg-open \.lesson-main \{ padding-right: calc\(var\(--pg-dock-w\) \+ 32px\); \}/);
  assert.match(style, /@media \(max-width: 640px\), \(max-width: 1279px\) and \(max-height: 560px\) \{\n {6}\.lesson-playground \{\n {8}top: 0;/);
  assert.match(lesson, /window\.matchMedia\('\(max-width: 640px\), \(max-width: 1279px\) and \(max-height: 560px\)'\)/);
  assert.match(cssRule('.lesson-playground-body'), /container-type: size;/);
});

function fakeNode(tag, box = {}) {
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    box,
    children: [],
    parentNode: null,
    listeners: {},
    attributes: {},
    style: {},
    dataset: {},
    hidden: false,
    textContent: '',
    offsetHeight: 300,
    classList: { add: name => classes.add(name), remove: name => classes.delete(name), toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: name => classes.has(name) },
    appendChild(child) {
      if (child.parentNode) child.parentNode.children = child.parentNode.children.filter(item => item !== child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(child) { return this.appendChild(child); },
    remove() {},
    setAttribute(name, value) { this.attributes[name] = String(value); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {},
    dispatchEvent() {},
    focus() {},
    getBoundingClientRect() { return { top: this.box.top || 0, bottom: this.box.bottom || 0 }; },
    compareDocumentPosition(other) { return (other.box.top || 0) > (this.box.top || 0) ? 4 : 2; },
  };
}

test('the walkthrough gives the right column to the playground and takes it back on close', () => {
  const frames = [];
  const doc = fakeNode('document');
  doc.body = fakeNode('body');
  doc.documentElement = fakeNode('html');
  doc.createElement = tag => fakeNode(tag);
  const window = {
    document: doc,
    innerWidth: 1600,
    innerHeight: 1000,
    scrollY: 0,
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ getPropertyValue: () => '92' }),
    requestAnimationFrame: fn => frames.push(fn),
    cancelAnimationFrame() {},
    addEventListener() {},
    removeEventListener() {},
  };
  const context = vm.createContext({ window, Node: { DOCUMENT_POSITION_FOLLOWING: 4 }, CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init && init.detail; } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'lesson-walkthrough.js'), 'utf8'), context);
  const article = fakeNode('article');
  const section = fakeNode('h2', { top: -900 });
  const figure = fakeNode('div', { top: -700 });
  figure.dataset.lfMounted = '1';
  const step = fakeNode('h3', { top: -100 });
  step.id = 'step-1';
  const next = fakeNode('h2', { top: 4000 });
  article.appendChild(figure);
  article.querySelectorAll = selector => (selector === 'h2, h3' ? [section, step, next] : selector.includes('lesson-figure') ? [figure] : []);
  article.querySelector = () => null;
  window.AIFSWalkthrough.mount(article, { path: 'phases/a/b' });
  const bar = article.children.find(child => child !== figure);
  bar.box = { top: -320, bottom: -300 };
  const flush = () => { while (frames.length) frames.shift()(); };
  article.listeners['lf:sync-ready'][0]({ target: figure });
  flush();
  assert.notEqual(figure.parentNode, article, 'the figure is pinned in split mode');
  window.AIFSWalkthrough.pauseSplit(true);
  flush();
  assert.equal(figure.parentNode, article, 'the pinned figure goes back into the text');
  window.AIFSWalkthrough.pauseSplit(false);
  flush();
  assert.notEqual(figure.parentNode, article, 'split mode comes back after the playground closes');
  window.AIFSWalkthrough.unmount();
});

function invoke(url, query) {
  const response = { headers: {} };
  const res = {
    setHeader(name, value) { response.headers[name.toLowerCase()] = value; },
    end(body) { response.body = body; },
    set statusCode(value) { response.status = value; },
  };
  const handler = lessonApi.createHandler({ loadAssets: () => ({
    template: '<html lang="en"><head></head><!-- AIFS:LESSON-SEO:START --><!-- AIFS:LESSON-SEO:END --><!-- AIFS:LESSON-FALLBACK:START --><!-- AIFS:LESSON-FALLBACK:END --><!-- AIFS:LESSON-HUBS:START --><!-- AIFS:LESSON-HUBS:END --></html>',
    manifest: { lessons: { 'phases/01-math/01-vectors': { path: 'phases/01-math/01-vectors', title: 'Vectors' } } },
    languageCodes: ['en'],
  }) });
  handler({ method: 'GET', url, query, headers: { accept: 'text/html' } }, res);
  return response;
}

function themeScript(source) {
  const match = source.slice(0, source.indexOf('</head>')).match(/<script>([\s\S]*?prefers-color-scheme[\s\S]*?)<\/script>/);
  assert.ok(match, 'the head sets the theme before the first paint');
  return match[1];
}

function runTheme(script, saved, systemDark) {
  const listeners = {};
  const root = { theme: '', setAttribute(name, value) { if (name === 'data-theme') this.theme = value; } };
  const query = { matches: systemDark, addEventListener(type, fn) { listeners.system = fn; } };
  const store = { value: saved };
  const context = {
    document: { documentElement: root },
    localStorage: { getItem: () => store.value },
    window: { matchMedia: () => query, addEventListener(type, fn) { listeners[type] = fn; } },
  };
  vm.runInNewContext(script, context);
  return { root, query, store, listeners };
}

test('both pages use the saved theme when it is light or dark, and the system setting for anything else', () => {
  for (const source of [lesson, page]) {
    const script = themeScript(source);
    assert.ok(source.indexOf(script) < source.indexOf('rel="stylesheet" href="style.css'), 'the theme is set before the stylesheet loads');
    for (const systemDark of [false, true]) {
      const system = systemDark ? 'dark' : 'light';
      assert.equal(runTheme(script, null, systemDark).root.theme, system);
      assert.equal(runTheme(script, '', systemDark).root.theme, system);
      assert.equal(runTheme(script, 'system', systemDark).root.theme, system);
      assert.equal(runTheme(script, 'light', systemDark).root.theme, 'light');
      assert.equal(runTheme(script, 'dark', systemDark).root.theme, 'dark');
    }
  }
  assert.match(lesson, /if \(stored === 'light' \|\| stored === 'dark'\) \{\n\s+root\.setAttribute\('data-theme', stored\);/);
});

test('the full screen page follows a system change and a theme saved in another tab', () => {
  const run = runTheme(themeScript(page), null, false);
  assert.equal(run.root.theme, 'light');
  run.query.matches = true;
  run.listeners.system();
  assert.equal(run.root.theme, 'dark');
  run.store.value = 'light';
  run.listeners.storage({ key: 'theme' });
  assert.equal(run.root.theme, 'light');
  run.store.value = null;
  run.listeners.storage({ key: 'aifs:progress:v2' });
  assert.equal(run.root.theme, 'light');
  run.listeners.storage({ key: null });
  assert.equal(run.root.theme, 'dark');
});

test('a lesson that needs JSPI gets no Run in browser button in a browser without it, and the same reason as the Playground', () => {
  const reasons = fs.readFileSync(path.join(__dirname, 'playground', 'src', 'ui', 'reasons.js'), 'utf8');
  const sentence = lesson.match(/var PLAYGROUND_NEEDS_UPDATE = '([^']+)';/)[1];
  assert.ok(reasons.includes("jspi: '" + sentence + "'"), 'one sentence in both places');
  const body = lesson.slice(lesson.indexOf('function playgroundRuns(item) {'), lesson.indexOf('function playgroundCodeFiles(item) {'));
  const runs = (WebAssembly, userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15') => vm.runInNewContext('(' + body.trim() + ')', { WebAssembly, navigator: { userAgent } });
  const jspiLesson = { run: 'browser', jspi: true };
  assert.equal(runs({ Suspending() {} })(jspiLesson), true);
  assert.equal(runs({ Suspender() {} })(jspiLesson), true);
  assert.equal(runs({})(jspiLesson), false);
  assert.equal(runs({})({ run: 'browser' }), true);
  assert.equal(runs({ Suspending() {} })({ run: 'local', jspi: true }), false);
  assert.equal(runs({})(null), false);
  for (const device of ['iPhone', 'iPad', 'iPod']) {
    const agent = 'Mozilla/5.0 (' + device + '; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
    assert.equal(runs({ Suspending() {} }, agent)(jspiLesson), false, device);
    assert.equal(runs({ Suspending() {} }, agent)({ run: 'browser' }), true, device);
  }
  const engine = fs.readFileSync(path.join(__dirname, 'playground', 'src', 'runtime', 'engine.js'), 'utf8');
  const rule = "/iPad|iPhone|iPod/.test(navigator.userAgent || '')";
  assert.ok(engine.includes(rule) && body.includes(rule), 'the lesson page and the runtime use one rule for iOS');
  assert.match(fs.readFileSync(path.join(__dirname, 'playground-loader.js'), 'utf8'), /var shared = sharedRuntime\(bundle, map\);[\s\S]*shared\.warm\(\);/);
  assert.match(lesson, /var runs = playgroundRuns\(item\);/);
  assert.match(lesson, /if \(item && !runs\) \{/);
  assert.match(fs.readFileSync(path.join(__dirname, 'playground', 'src', 'index.js'), 'utf8'), /mode: 'local', reason: 'jspi'/);
});

test('closing returns focus when the browser left it on the page body, and a done step keeps full contrast', () => {
  assert.match(lesson, /var returnFocus = !active \|\| active === document\.body \|\| playground\.dock\.contains\(active\);/);
  assert.match(style, /\.lesson-action-step\.is-done \.lesson-action-step-num,\n\s+\.lesson-action-step\.is-done \.lesson-action-step-copy \{\n\s+opacity: 1;/);
});

test('the lesson route keeps playground=1 so a link can open the playground, and drops any other value', () => {
  assert.equal(invoke('/learn/math/vectors?playground=1', { cleanPhase: 'math', cleanLesson: 'vectors', playground: '1' }).status, 200);
  const legacy = invoke('/lesson?path=phases%2F01-math%2F01-vectors&playground=1', { path: 'phases/01-math/01-vectors', playground: '1' });
  assert.equal(legacy.status, 308);
  assert.equal(legacy.headers.location, '/learn/math/vectors?playground=1');
  const other = invoke('/learn/math/vectors?playground=yes', { cleanPhase: 'math', cleanLesson: 'vectors', playground: 'yes' });
  assert.equal(other.status, 308);
  assert.equal(other.headers.location, '/learn/math/vectors');
});

test('the full screen page uses the loader, stays out of search and links back to the lesson', () => {
  assert.match(page, /<meta name="robots" content="noindex">/);
  assert.match(page, /<script src="playground-loader\.js\?v=[0-9a-z]+"><\/script>/);
  assert.doesNotMatch(page, /playground\/dist|import\(|type="module"/);
  assert.match(page, /playground\.open\(main, path, \{\n\s+title: loaded\[1\],\n\s+layout: 'page',\n\s+url: lessonUrl,\n\s+share: \{/);
  assert.match(page, /hash: window\.location\.hash,/);
  assert.match(page, /window\.history\.replaceState\(null, '', window\.location\.pathname \+ window\.location\.search\)/);
  assert.match(lesson, /share: \{ url: new URL\('playground\?path=' \+ encodeURIComponent\(lessonPath\), document\.baseURI\)\.href \}/);
  assert.match(page, /'\?path=' \+ encodeURIComponent\(path\) \+ '&playground=1'/);
  assert.match(page, /window\.AIFSProgress\.setCheckpoint\(path, 'ran', true, 'browser'\)/);
  assert.match(fs.readFileSync(path.join(__dirname, 'header.js'), 'utf8'), /\|highlights\|playground\|/);
});

test('CI runs the playground tests next to the practice tests', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'curriculum.yml'), 'utf8');
  const practice = workflow.indexOf('site/test_practice.js');
  const playground = workflow.indexOf('node --test site/test_playground_build.js site/test_playground_loader.js site/test_playground_lesson.js');
  assert.ok(practice > 0 && playground > practice && playground - practice < 400);
});

test('the dock has a resize grip that keeps its size and works from the keyboard', () => {
  assert.match(lesson, /<div class="lesson-playground-grip" role="separator" tabindex="0" aria-label="Resize the playground"><\/div>/);
  assert.match(lesson, /var PLAYGROUND_SIZE_KEY = 'aifs:playground-size';/);
  assert.match(lesson, /var grow = side \? 'ArrowLeft' : 'ArrowUp';/);
  assert.match(style, /\.lesson-playground-grip \{ display: none; \}/);
});

test('mapped lessons still list every file in the code folder', () => {
  assert.match(lesson, /renderPlaygroundAction\(panel, item\);\n\s+renderSetupNote\(panel, item\);\n\s+repositoryDirectoryFetch\(lessonPath \+ '\/code'/);
});

test('every lesson can open the Playground and run its Python blocks', () => {
  assert.match(lesson, /<button class="lesson-action-playground" type="button" data-playground-open hidden>Playground<\/button>/);
  assert.match(lesson, /playgroundAvailable\(\)\.then\(function \(ok\) \{ playgroundButton\.hidden = !ok; \}\);/);
  assert.match(lesson, /data-playground-open>Open Playground<\/button>/);
  assert.match(lesson, /article\.querySelectorAll\('\.cb\[data-lang="python"\]'\)/);
  assert.match(lesson, /blocks\.slice\(0, index \+ 1\)/);
  assert.match(lesson, /if \(view && playground\.view === view && view\.tryCode\) view\.tryCode\(code\);/);
  assert.match(lesson, /if \(available\) openPlayground\(null, false\);/);
  assert.match(lesson, /tryInPlayground\(button, playgroundScript\(blocks\.slice\(0, index \+ 1\)\)\);/);
  assert.match(lesson, /from\\s\+__future__/);
  assert.match(lesson, /return !\/\^\\s\*\[%!\]\/\.test\(line\);/);
  assert.match(lesson, /return !file\.type \|\| file\.type === 'file';/);
  assert.match(lesson, /!detail\.lesson/);
  assert.match(lesson, /min: Math\.min\(max, PLAYGROUND_MIN_HEIGHT \+ chrome\)/);
});
