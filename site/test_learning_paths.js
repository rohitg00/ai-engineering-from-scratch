const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const learningPaths = fs.readFileSync(path.join(__dirname, 'learning-paths.html'), 'utf8');
const learningPathsCss = fs.readFileSync(path.join(__dirname, 'learning-paths.css'), 'utf8');
const learningPathsJs = fs.readFileSync(path.join(__dirname, 'learning-paths.js'), 'utf8');
const startGuide = require('./start-guide.js');

const domains = [
  { id: 'building-and-deploying', title: 'Building and Deploying AI Applications', children: 6 },
  { id: 'software-fundamentals', title: 'Software Engineering Fundamentals', children: 5 },
  { id: 'coding-agents', title: 'Agent-Assisted Engineering', children: 8 },
  { id: 'shaping-the-build', title: 'Product Judgment and Delivery', children: 8 },
];

const expectedCareerTitles = new Map([
  ['forward-deployed-ai-engineer', 'Customer AI Deployment'],
  ['ai-developer-relations-engineer', 'Developer Experience and Education'],
  ['ai-data-engineer', 'AI Data Systems'],
  ['agentic-ai-engineer', 'Agent Systems Engineering'],
  ['applied-ai-engineer', 'LLM Product Engineering'],
  ['ai-evaluation-reliability-engineer', 'AI Evaluation and Reliability'],
]);

const careerRoutes = Array.from(expectedCareerTitles, ([id, title]) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'learning-paths', `${id}.json`), 'utf8'));
  return { id, title, manifest };
});

function sectionSource(id) {
  const start = learningPaths.indexOf(`<section class="skills-domain" id="${id}"`);
  assert.notEqual(start, -1, `${id} section is missing`);
  const end = learningPaths.indexOf('</section>', start);
  assert.notEqual(end, -1, `${id} section is not closed`);
  return learningPaths.slice(start, end);
}

function careerSectionSource() {
  const start = learningPaths.indexOf('<section class="career-routes learning-paths-container" id="career-routes"');
  assert.notEqual(start, -1, 'career routes section is missing');
  const end = learningPaths.indexOf('<section class="lp-door-panel" id="door-advanced"', start);
  assert.notEqual(end, -1, 'career routes section is not closed before the advanced door');
  return learningPaths.slice(start, end);
}

test('homepage nodes open the expanded learning paths domains', () => {
  assert.match(homepage, /href="learning-paths\.html"[\s\S]*?>\s*<span>Explore Learning Paths<\/span>/);
  assert.match(homepage, /href="learning-paths\.html#career-routes">Browse career routes<\/a>/);
  assert.match(homepage, /<figcaption class="learning-paths-compact-root">\s*<strong>AI Engineering<\/strong>\s*<span>4 connected domains<\/span>\s*<\/figcaption>/);
  assert.match(homepage, /@media \(max-width: 600px\)[\s\S]*?\.learning-paths-figure\s*\{[\s\S]*?display: grid;[\s\S]*?gap: 8px;[\s\S]*?padding: 12px;/);
  assert.match(homepage, /@media \(max-width: 600px\)[\s\S]*?\.learning-paths-figure picture\s*\{\s*display: none;\s*\}/);
  assert.match(homepage, /@media \(max-width: 600px\)[\s\S]*?\.learning-paths-node\s*\{[\s\S]*?position: relative;[\s\S]*?min-height: 48px;/);
  assert.match(homepage, /@media \(max-width: 600px\)[\s\S]*?\.learning-paths-node-label\s*\{[\s\S]*?position: static;[\s\S]*?clip: auto;/);
  for (const domain of domains) {
    assert.match(homepage, new RegExp(`href="learning-paths\\.html#${domain.id}"`));
    assert.match(learningPaths, new RegExp(`href="#${domain.id}"`));
  }
});

test('homepage starting points link directly to four lessons and stack on phones', () => {
  const css = fs.readFileSync(path.join(__dirname, 'course-home.css'), 'utf8');
  assert.match(homepage, /href="course-home\.css\?v=/);
  assert.match(css, /\.masthead-cta\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 768px\)[\s\S]*?\.manual-masthead\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(css, /grid-template-areas: "intro" "kit" "plot" "starts"/);
  assert.match(homepage, /class="course-intro"[\s\S]*?class="course-kit"[\s\S]*?class="descent"[\s\S]*?class="masthead-start"/,
    'the tab order should follow the stack on phones');
  assert.doesNotMatch(css, /\.next-step--new\s*\{[^}]*display: none/);
  const starts = [...homepage.matchAll(/class="masthead-start-row" href="lesson\?path=(phases\/(\d+)-[^"]+)"/g)];
  assert.deepEqual(starts.map(match => match[2]), ['00', '01', '10', '14']);
  for (const [, lesson] of starts) assert.ok(fs.existsSync(path.join(root, lesson, 'docs', 'en.md')), lesson);
});

test('every core learning path exposes clickable child competencies', () => {
  let totalChildren = 0;
  for (const domain of domains) {
    const source = sectionSource(domain.id);
    assert.match(source, new RegExp(`<h2[^>]*>${domain.title}</h2>`));
    assert.match(source, /class="skills-domain-root-link"[^>]+learningPath=/);
    const children = source.match(/<a class="skills-node"/g) || [];
    assert.equal(children.length, domain.children, `${domain.id} child count drifted`);
    totalChildren += children.length;
  }
  assert.equal(totalChildren, 27);
});

test('software foundations follows five capability branches backed by lessons', () => {
  const source = sectionSource('software-fundamentals');
  for (const branch of [
    'End-to-End Application Delivery',
    'Data Lifecycle and Storage',
    'System Architecture and Boundaries',
    'Secure and Resilient Systems',
    'Production Scale and Service Ownership',
  ]) {
    assert.match(source, new RegExp(`<strong>${branch}</strong>`));
  }
  assert.match(source, /class="skills-domain-children skills-domain-children--five"/);
  assert.match(source, /Open representative lesson/);
  assert.match(source, /13-lesson foundation path · 730 minutes/);
  assert.match(source, /17-infrastructure-and-production\/25-security-secrets-audit/);
});

test('domain route totals match their canonical manifests', () => {
  assert.match(sectionSource('building-and-deploying'), /12-lesson path · 780 minutes/);
  assert.match(sectionSource('software-fundamentals'), /13-lesson foundation path · 730 minutes/);
  assert.match(sectionSource('coding-agents'), /16-lesson path · 900 minutes/);
});

test('agent-assisted route teaches the declared workbench prerequisites first', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'learning-paths', 'using-coding-agents.json'), 'utf8'));
  const indices = new Map(manifest.lessons.map((entry, index) => [Number(path.basename(entry.path).slice(0, 2)), index]));
  for (const entry of manifest.lessons) {
    const number = Number(path.basename(entry.path).slice(0, 2));
    const docs = fs.readFileSync(path.join(root, entry.path, 'docs', 'en.md'), 'utf8');
    const prerequisites = docs.split('\n').find(line => line.startsWith('**Prerequisites:**'));
    assert.ok(prerequisites, `${entry.path} must declare prerequisites`);
    const declared = Array.from(prerequisites.matchAll(/(?:·\s*|lessons?\s+|and\s+|to\s+)(\d{1,2})\b/g), match => Number(match[1]));
    for (const prerequisite of declared) {
      if (indices.has(prerequisite)) {
        assert.ok(indices.get(prerequisite) < indices.get(number), `${number} appears before its declared prerequisite ${prerequisite}`);
      }
    }
  }
  assert.equal(manifest.lessons.reduce((sum, entry) => sum + entry.minutes, 0), manifest.estimatedMinutes);
});

test('every child node resolves to a real local lesson', () => {
  const hrefs = Array.from(learningPaths.matchAll(/<a class="skills-node" href="lesson\?path=([^&"]+)&amp;learningPath=([^"]+)"/g));
  assert.equal(hrefs.length, 27);
  for (const match of hrefs) {
    const lessonPath = decodeURIComponent(match[1]);
    const learningPath = match[2];
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'learning-paths', `${learningPath}.json`), 'utf8'));
    assert.equal(
      fs.existsSync(path.join(root, lessonPath, 'docs', 'en.md')),
      true,
      `${lessonPath} does not resolve to a published lesson`
    );
    assert.equal(
      manifest.lessons.some(lesson => lesson.path === lessonPath),
      true,
      `${lessonPath} is not part of ${learningPath}`
    );
  }
});

test('career routes are collapsed guides with one plain line each', () => {
  const source = careerSectionSource();
  assert.equal((source.match(/<details class="career-guide"/g) || []).length, careerRoutes.length);
  assert.doesNotMatch(source, /<details class="career-guide"[^>]*\sopen[\s>]/);
  assert.equal((source.match(/<span class="career-guide-line">[^<]{20,}<\/span>/g) || []).length, careerRoutes.length);
  assert.equal((source.match(/<span>Role<\/span>/g) || []).length, careerRoutes.length);
  assert.doesNotMatch(source, /Work family|<dt>Baseline<\/dt>|overlay|Shared delivery practice/);
  assert.equal((source.match(/>Study specialist lessons<\/a>/g) || []).length, careerRoutes.length);
  assert.doesNotMatch(source, /career-path-card|Start path/);

  for (const career of careerRoutes) {
    const manifest = career.manifest;
    const guideId = `career-route-${career.id}`;
    const firstLesson = manifest.lessons[0].path;
    const href = `lesson?path=${firstLesson}&amp;learningPath=${career.id}`;
    assert.equal(source.includes(`id="${guideId}" data-career-guide="${career.id}"`), true, `${career.id} guide is missing`);
    assert.equal(source.includes(`<strong>${career.title}</strong>`), true, `${career.id} work-family title is missing`);
    assert.equal(source.includes(manifest.commonTitles.join(' · ')), true, `${career.id} search titles drifted from its manifest`);
    assert.equal(source.includes(`${manifest.lessons.length} specialist lessons · ${manifest.estimatedMinutes} minutes`), true, `${career.id} guided time is missing`);
    assert.equal(source.includes(`href="${href}"`), true, `${career.id} guide does not open its specialist lessons`);
  }
});

test('career route manifests are honest evidence-building overlays', () => {
  for (const career of careerRoutes) {
    const manifest = career.manifest;
    assert.equal(manifest.id, career.id);
    assert.equal(manifest.title, career.title);
    assert.equal(manifest.kind, 'career-route');
    assert.equal(manifest.workFamily, career.title);
    assert.equal(manifest.sourceBasis.reviewedAt, '2026-08-29');
    assert.match(manifest.sourceBasis.method, /primary job descriptions/i);
    assert.ok(manifest.commonTitles.length >= 3);
    assert.ok(manifest.responsibilities.length >= 3);
    assert.ok(manifest.goodFitIf.length >= 2);
    assert.ok(manifest.baseline.length >= 2);
    assert.ok(manifest.portfolioProof.evidence.length >= 3);
    assert.ok(manifest.readinessCriteria.length >= 4);
    assert.ok(manifest.coverage.strong.length >= 2);
    assert.ok(manifest.coverage.partial.length >= 1);
    assert.ok(manifest.coverage.outsideCourse.length >= 1);
    assert.match(manifest.boundary, /specialist overlay/i);
    assert.match(manifest.timeNote, /lesson time only/i);
    assert.match(manifest.completionClaim, /does not guarantee/i);
    assert.equal(manifest.stages.length, 4);
    assert.deepEqual(
      manifest.stages.map(stage => stage.id),
      ['common-core', 'role-practice', 'proof-project', 'interview-readiness-evidence']
    );
    for (const stage of manifest.stages) {
      assert.ok(stage.outcome.length > 20, `${career.id} ${stage.id} needs a concrete outcome`);
      assert.ok(stage.artifact.length > 20, `${career.id} ${stage.id} needs a concrete artifact`);
      assert.ok(stage.lessonPaths.length > 0, `${career.id} ${stage.id} needs lessons`);
    }

    const lessonPaths = manifest.lessons.map(lesson => lesson.path);
    const stagePaths = manifest.stages.flatMap(stage => stage.lessonPaths);
    assert.deepEqual(stagePaths, lessonPaths, `${career.id} stages must partition lessons in route order`);
    assert.deepEqual(manifest.lessons.map(lesson => lesson.order), Array.from({ length: manifest.lessons.length }, (_, index) => index + 1));
    assert.equal(manifest.lessons.reduce((total, lesson) => total + lesson.minutes, 0), manifest.estimatedMinutes);
    assert.equal(new Set(lessonPaths).size, manifest.lessons.length);
    assert.doesNotMatch(JSON.stringify(manifest), /https?:\/\/|[–—]/);
    for (const lesson of manifest.lessons) {
      assert.equal(
        fs.existsSync(path.join(root, lesson.path, 'docs', 'en.md')),
        true,
        `${career.id} references missing lesson ${lesson.path}`
      );
    }
  }
});

test('career guidance states the prerequisite and employment boundaries', () => {
  const source = careerSectionSource();
  assert.match(source, /specialist lessons to learn after the basics/i);
  assert.match(source, /does not guarantee a job/i);
  assert.match(source, /guided lesson time only/i);
  assert.match(source, /exclude foundation work, independent projects, and professional experience/i);
  assert.match(source, /href="#software-fundamentals">Engineering basics<\/a>/);
  assert.match(source, /href="#building-and-deploying">AI application basics<\/a>/);
  assert.match(source, /Which work would you want to repeat every week\?/);
  assert.match(source, /What you would own/);
  assert.match(source, /Portfolio proof/);
  assert.match(source, /Course coverage and gaps/);
  assert.doesNotMatch(source, /[–—]/);
});

test('learning paths stays navigable on narrow screens and uses a neutral root', () => {
  assert.match(learningPaths, /<title>AI Engineering Learning Paths - AI Engineering from Scratch<\/title>/);
  assert.match(learningPaths, /<span class="learning-paths-eyebrow">4 core paths · 6 career routes<\/span>/);
  assert.match(learningPaths, /<h1 id="learningPathsTitle">AI Engineering Learning Paths<\/h1>/);
  assert.match(learningPathsCss, /@media \(max-width: 600px\)[\s\S]*?\.skills-domain-children\s*\{[\s\S]*?grid-template-columns: 1fr/);
  assert.match(learningPathsCss, /\.skills-domain-children\s*\{[\s\S]*?grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);[\s\S]*?min-width: 0;/);
  assert.match(learningPathsCss, /\.skills-domain-children--five\s*\{[\s\S]*?grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
  assert.match(learningPathsCss, /@media \(max-width: 900px\)[\s\S]*?\.skills-domain-children--five\s*\{[\s\S]*?grid-template-columns: 1fr/);
  assert.match(learningPathsCss, /@media \(max-width: 900px\)[\s\S]*?\.skills-domain-children--five \.skills-node::before\s*\{[\s\S]*?display: block/);
  assert.match(learningPathsCss, /@media \(max-width: 600px\)[\s\S]*?\.skills-domain-children \.skills-node::before\s*\{[\s\S]*?display: block/);
  assert.match(learningPathsCss, /\.skills-domain-children:not\(\.skills-domain-children--five\) \.skills-node:nth-child\(n \+ 5\)::before\s*\{\s*display: block;\s*height: 28px;\s*\}/);
  assert.match(learningPathsCss, /@media \(max-width: 900px\)[\s\S]*?\.skills-domain-children:not\(\.skills-domain-children--five\) \.skills-node:nth-child\(n \+ 3\)::before\s*\{\s*display: block;\s*height: 28px;\s*\}/);
  assert.match(learningPathsCss, /@media \(max-width: 600px\)[\s\S]*?\.skills-domain-children:not\(\.skills-domain-children--five\) \.skills-node:nth-child\(n \+ 3\)::before\s*\{\s*height: 0;\s*\}/);
  assert.doesNotMatch(learningPathsCss, /\.skills-node:nth-child\(n \+ (?:3|5)\)::before\s*\{[^}]*display:\s*none/);
  assert.match(learningPathsCss, /\.career-guide-grid\s*\{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(learningPathsCss, /@media \(max-width: 900px\)[\s\S]*?\.career-guide-grid\s*\{[\s\S]*?grid-template-columns: 1fr/);
  assert.match(learningPathsCss, /\.career-guide-grid p,[\s\S]*?\.career-guide-grid li\s*\{[\s\S]*?font-size: 1rem/);
  assert.doesNotMatch(learningPathsCss, /min-width: calc\(var\(--child-count\)/);
  assert.doesNotMatch(learningPaths, /class="skills-domain-scroller" tabindex=/);
  assert.match(learningPathsCss, /\.learning-paths-domain-link:focus-visible/);
  assert.match(learningPathsCss, /\.career-guide > summary:focus-visible/);
  assert.match(learningPathsCss, /\.career-guide-cta:focus-visible/);
  assert.match(learningPathsCss, /\.skills-node:focus-visible/);
  for (const filename of ['006-ai-engineering-learning-paths.svg', '006-ai-engineering-learning-paths-mobile.svg']) {
    const svg = fs.readFileSync(path.join(__dirname, 'assets', 'figures', filename), 'utf8');
    assert.match(svg, /\.root\{fill:#fafaf5;stroke:#1a1a1a;stroke-width:3\}/);
    assert.doesNotMatch(svg, /\.root\{fill:#3553ff/);
  }
});

test('career chooser hash navigation reveals and focuses a guide', () => {
  assert.match(learningPathsJs, /function careerGuideFromHash\(hash\)/);
  assert.match(learningPathsJs, /guide\.matches\('details\.career-guide'\)/);
  assert.match(learningPathsJs, /function closeOtherCareerGuides\(activeGuide\)/);
  assert.match(learningPathsJs, /if \(guide !== activeGuide\) guide\.open = false/);
  assert.match(learningPathsJs, /guide\.open = true/);
  assert.match(learningPathsJs, /addEventListener\('hashchange'/);
  assert.match(learningPathsJs, /if \(revealCareerGuide\(hash, moveFocus\)\) return;/);
  assert.match(learningPathsJs, /prefers-reduced-motion: reduce/);
});

test('learning paths shares the site theme preference', () => {
  assert.match(learningPaths, /<script src="start-guide\.js\?v=\d{8}[a-z]"><\/script>\s*<script src="learning-paths\.js\?v=\d{8}[a-z]"><\/script>/);
  assert.match(learningPaths, /<link rel="stylesheet" href="learning-paths\.css\?v=\d{8}[a-z]">/);
  assert.match(learningPathsJs, /localStorage\.getItem\('theme'\)/);
  assert.match(learningPathsJs, /localStorage\.setItem\('theme', theme\)/);
  assert.match(learningPathsJs, /prefers-color-scheme: dark/);
  assert.match(learningPathsJs, /addEventListener\('storage'/);
});

function loadLearningPathsPage(initialHash, { beginner = false, hostname = 'aiengineeringfromscratch.com' } = {}) {
  const vm = require('node:vm');
  const listeners = { document: {}, window: {} };
  const attrs = el => ({
    setAttribute(name, value) { el.attributes[name] = String(value); },
    getAttribute(name) { return name in el.attributes ? el.attributes[name] : null; },
    removeAttribute(name) { delete el.attributes[name]; },
  });
  const guide = {
    id: 'career-route-ai-data-engineer',
    open: false,
    listeners: {},
    matches: selector => selector === 'details.career-guide',
    addEventListener(type, fn) { this.listeners[type] = fn; },
    querySelector: () => null,
    scrollIntoView() {},
  };
  const location = { hostname, pathname: '/learning-paths.html', search: '', hash: initialHash };
  const history = { state: null, length: 1, calls: [], replaceState(state, title, url) { this.calls.push(url); location.hash = url.includes('#') ? url.slice(url.indexOf('#')) : ''; } };
  function createElement(tag) {
    const node = { tag, attributes: {}, children: [], appendChild(child) { this.children.push(child); } };
    return Object.assign(node, attrs(node));
  }
  const documentElement = createElement('html');
  const beginnerBody = createElement('div');
  beginnerBody.setAttribute('data-door-render', 'new');
  const document = {
    documentElement,
    createElement,
    createTextNode: text => text,
    addEventListener: (type, fn) => { listeners.document[type] = fn; },
    getElementById: id => (id === guide.id ? guide : null),
    querySelector: () => null,
    querySelectorAll: selector => {
      if (selector === 'details.career-guide') return [guide];
      if (selector === '[data-door-render]' && beginner) return [beginnerBody];
      return [];
    },
  };
  const window = {
    location,
    history,
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: () => 0,
    addEventListener: (type, fn) => { listeners.window[type] = fn; },
  };
  const context = vm.createContext({ window, document, localStorage: { getItem: () => null, setItem() {} } });
  if (beginner) {
    for (const file of ['progress.js', 'start-guide.js']) {
      vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context);
    }
  }
  vm.runInContext(learningPathsJs, context);
  listeners.document.DOMContentLoaded();
  return { guide, location, history, documentElement, beginnerBody };
}

test('opening and closing a career guide keeps the hash in step without new history entries', () => {
  const page = loadLearningPathsPage('');
  page.guide.open = true;
  page.guide.listeners.toggle();
  assert.equal(page.location.hash, '#career-route-ai-data-engineer');
  page.guide.open = false;
  page.guide.listeners.toggle();
  assert.equal(page.location.hash, '');
  assert.deepEqual(page.history.calls, ['/learning-paths.html#career-route-ai-data-engineer', '/learning-paths.html']);
  assert.equal(page.history.length, 1);
});

test('closing a guide that is not the current hash leaves the hash alone', () => {
  const page = loadLearningPathsPage('#overview');
  page.guide.open = false;
  page.guide.listeners.toggle();
  assert.equal(page.location.hash, '#overview');
  assert.deepEqual(page.history.calls, []);
});

test('a career route hash opens the builder door and the guide without saving the level', () => {
  const page = loadLearningPathsPage('#career-route-ai-data-engineer');
  assert.equal(page.documentElement.getAttribute('data-lp-door'), 'builder');
  assert.equal(page.documentElement.getAttribute('data-lp-js'), '');
  assert.equal(page.guide.open, true);
});

test('hero asks one question with three door buttons built from the shared start guide', () => {
  const hero = learningPaths.slice(learningPaths.indexOf('<section class="lp-hero'), learningPaths.indexOf('<section class="lp-door-panel"'));
  assert.match(hero, /<p class="lp-question" id="lpQuestion">Where are you starting from\?<\/p>/);
  assert.match(hero, /class="lp-doors" role="group" aria-labelledby="lpQuestion"/);
  const buttons = Array.from(hero.matchAll(/<button class="lp-door" type="button" data-door="([a-z]+)" aria-pressed="false" aria-controls="door-\1"><span class="lp-door-label">([^<]+)<\/span><strong class="lp-door-question">([^<]+)<\/strong><span class="lp-door-promise">([^<]+)<\/span><\/button>/g));
  assert.deepEqual(buttons.map(match => [match[1], match[2], match[3], match[4]]), startGuide.DOORS.map(door => [door.id, door.label, door.question, door.promise]));
  assert.match(hero, /<a class="lp-search" href="catalog" data-cmd-palette>/);
  assert.match(hero, /<p class="lp-nojs">[^<]*<a href="catalog">catalog<\/a>[^<]*<a href="roadmap">roadmap<\/a>/);
  assert.doesNotMatch(hero, /Explore by knowledge|Explore by outcome|learning-paths-entry-nav/);
  for (const door of startGuide.DOORS) {
    assert.match(learningPaths, new RegExp(`<section class="lp-door-panel" id="door-${door.id}" data-door-panel="${door.id}"`));
  }
  assert.equal((learningPaths.match(/data-door-change/g) || []).length, 3);
  assert.match(learningPathsCss, /\[data-lp-js\] \.lp-door-panel\s*\{\s*display: none;/);
  assert.match(learningPathsCss, /\[data-lp-door="new"\] #door-new,\s*\[data-lp-door="builder"\] #door-builder,\s*\[data-lp-door="advanced"\] #door-advanced\s*\{\s*display: block;/);
});

test('door choice is applied before first paint and persisted through the shared start guide', () => {
  assert.match(learningPathsJs, /root\.setAttribute\('data-lp-js', ''\);\s*setAttr\('data-lp-door', doorFromHash\(window\.location\.hash\) \|\| savedLevel\(\)\);/);
  assert.match(learningPathsJs, /if \(!persist\) return;\s*if \(Start\) Start\.setLevel\(level\);/);
  assert.match(learningPathsJs, /if \(door && door !== level && window\.history && window\.history\.replaceState\)/);
  assert.match(learningPathsJs, /showDoor\(null, true\)/);
  assert.match(learningPathsJs, /Start\.setGoal\(goal\.id\)/);
  assert.match(learningPathsJs, /var keyboard = event\.detail === 0;/);
  const head = learningPaths.slice(0, learningPaths.indexOf('</head>'));
  assert.ok(head.indexOf('start-guide.js') < head.indexOf('learning-paths.js'), 'start guide loads before the page script');
  assert.doesNotMatch(head, /learning-paths\.js[^"]*" (?:defer|async)/);
});

test('the first beginner lesson links to Playground on the hosted site and in local preview', () => {
  for (const [hostname, expected] of [
    ['aiengineeringfromscratch.com', '/learn/ml-fundamentals/what-is-machine-learning?playground=1'],
    ['localhost', 'lesson?path=phases%2F02-ml-fundamentals%2F01-what-is-machine-learning&playground=1'],
  ]) {
    const { beginnerBody } = loadLearningPathsPage('#door-new', { beginner: true, hostname });
    const firstLesson = beginnerBody.children.find(node => node.className === 'lp-first');
    const link = firstLesson.children.find(node => node.tag === 'a');
    assert.equal(link.children[0].textContent, 'Run your first lesson');
    assert.equal(link.getAttribute('href'), expected);
  }
});

test('builder door holds goals, the placement mount, and the career routes', () => {
  const builder = learningPaths.slice(learningPaths.indexOf('id="door-builder"'), learningPaths.indexOf('id="door-advanced"'));
  assert.match(builder, /data-door-render="builder"/);
  assert.match(builder, /<div id="placementCheck"><\/div>/);
  assert.match(builder, /id="career-routes"/);
  assert.match(learningPaths, /<link rel="stylesheet" href="placement\.css\?v=\d{8}[a-z]">/);
  assert.match(learningPaths, /<script src="content-source\.js\?v=\d{8}[a-z]"><\/script>\s*<script src="placement\.js\?v=\d{8}[a-z]" defer><\/script>/);
});

test('the truth note sits under the route list as one line with the full text folded', () => {
  const source = careerSectionSource();
  const guidesEnd = source.lastIndexOf('</details>', source.indexOf('<details class="career-truth-note">'));
  assert.ok(source.indexOf('<details class="career-truth-note">') > source.indexOf('class="career-guides"'));
  assert.ok(guidesEnd > source.lastIndexOf('data-career-guide='));
  assert.match(source, /<details class="career-truth-note">\s*<summary>[^<]{20,120}<\/summary>\s*<p>[^<]*does not guarantee a job[^<]*<\/p>/);
  assert.doesNotMatch(source, /Read this first/);
});

test('builders can choose a focused tools and MCP goal in curriculum order', () => {
  assert.deepEqual(startGuide.GOALS.map(goal => goal.id), ['rag', 'agent', 'llm', 'production', 'tools-mcp']);
  const goal = startGuide.goalById('tools-mcp');
  assert.equal(goal.title, 'Connect tools with MCP');
  assert.equal(goal.lessons.length, 8);
  assert.equal(new Set(goal.lessons).size, goal.lessons.length);
  assert.deepEqual(goal.lessons.map(lesson => path.basename(lesson)), [
    '02-function-calling-deep-dive',
    '05-tool-schema-design',
    '06-mcp-fundamentals',
    '07-building-an-mcp-server',
    '08-building-an-mcp-client',
    '09-mcp-transports',
    '15-mcp-security-tool-poisoning',
    '16-mcp-security-oauth-2-1',
  ]);
  for (const lessonPath of goal.lessons) {
    assert.ok(lessonPath.startsWith('phases/13-tools-and-protocols/'));
  }
  assert.equal(goal.project, 'phases/19-capstone-projects/21-tool-registry-schema-validation');
  for (const lessonPath of goal.lessons.concat(goal.project)) {
    const title = learningPathsJs.match(new RegExp(`'${lessonPath}': '([^']+)'`));
    assert.ok(title, `${lessonPath} needs a title`);
    const heading = fs.readFileSync(path.join(root, lessonPath, 'docs', 'en.md'), 'utf8').split('\n')[0];
    assert.equal(title[1], heading.replace(/^# /, ''), `${lessonPath} title must match its H1 exactly`);
  }
});

test('five goal cards use five desktop columns and stack on smaller screens', () => {
  assert.match(learningPathsCss, /\.lp-goals\s*\{[^}]*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\);/);
  assert.match(learningPathsCss, /@media \(max-width: 1100px\)\s*\{\s*\.lp-goals\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(learningPathsCss, /@media \(max-width: 600px\)[\s\S]*?\.lp-goals,\s*\.lp-links\s*\{\s*grid-template-columns: 1fr;/);
});

test('every goal lesson has a readable title that matches its lesson heading', () => {
  for (const goal of startGuide.GOALS) {
    for (const lessonPath of goal.lessons.concat(goal.project)) {
      const match = learningPathsJs.match(new RegExp(`'${lessonPath}': '([^']+)'`));
      assert.ok(match, `${lessonPath} has no title`);
      const heading = fs.readFileSync(path.join(root, lessonPath, 'docs', 'en.md'), 'utf8').split('\n')[0];
      assert.ok(heading.includes(match[1]), `${match[1]} is not in ${heading}`);
    }
  }
  assert.match(learningPathsJs, /var REPO_TREE = 'https:\/\/github\.com\/rohitg00\/ai-engineering-from-scratch\/tree\/main\/'/);
  assert.match(learningPathsJs, /item\.repo \? REPO_TREE \+ item\.href : item\.href/);
});

test('domains expand under the diagram with one start button and the rest folded', () => {
  const overview = learningPaths.slice(learningPaths.indexOf('id="overview"'), learningPaths.indexOf('</main>'));
  const starts = {
    'building-and-deploying': ['phases/11-llm-engineering/01-prompt-engineering', 'building-and-deploying-ai-applications'],
    'software-fundamentals': ['phases/00-setup-and-tooling/01-dev-environment', 'software-engineering-fundamentals'],
    'coding-agents': ['phases/14-agent-engineering/31-agent-workbench-why-models-fail', 'using-coding-agents'],
    'shaping-the-build': ['phases/14-agent-engineering/47-outcomes-before-output', 'shaping-the-build'],
  };
  for (const domain of domains) {
    assert.ok(overview.includes(`id="${domain.id}"`), `${domain.id} must live inside the overview region`);
    assert.match(overview, new RegExp(`class="learning-paths-domain-link" href="#${domain.id}" aria-controls="${domain.id}"`));
    const source = sectionSource(domain.id);
    const [lessonPath, learningPath] = starts[domain.id];
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'learning-paths', `${learningPath}.json`), 'utf8'));
    assert.equal(manifest.lessons[0].path, lessonPath);
    const heading = fs.readFileSync(path.join(root, lessonPath, 'docs', 'en.md'), 'utf8').split('\n')[0];
    const button = source.match(/<a class="skills-domain-root-link" href="([^"]+)">Start with: ([^<]+)<\/a>/);
    assert.ok(button, `${domain.id} needs a Start with button`);
    assert.equal(button[1], `lesson?path=${lessonPath}&amp;learningPath=${learningPath}`);
    assert.ok(heading.includes(button[2]), `${button[2]} is not the first lesson title`);
    assert.equal((source.match(/class="skills-domain-root-link"/g) || []).length, 1);
    assert.match(source, new RegExp(`<details class="skills-domain-more">\\s*<summary><span>See all ${domain.children} capabilities</span></summary>`));
    assert.doesNotMatch(source, /<details class="skills-domain-more" open/);
  }
  assert.match(learningPathsCss, /\[data-lp-js\] \.skills-domain\s*\{\s*display: none;/);
  assert.match(learningPathsJs, /var DOMAINS = \['building-and-deploying', 'software-fundamentals', 'coding-agents', 'shaping-the-build'\];/);
  assert.match(learningPathsJs, /setAttr\('data-lp-domain', domainFromHash\(window\.location\.hash\)\);/);
});

test('the newsletter lands above the footer because the overview closes the page', () => {
  const afterOverview = learningPaths.slice(learningPaths.indexOf('<section class="learning-paths-overview'));
  const overviewOpen = afterOverview.indexOf('<section class="learning-paths-overview');
  assert.equal(overviewOpen, 0);
  const newsletter = fs.readFileSync(path.join(__dirname, 'newsletter.js'), 'utf8');
  assert.match(newsletter, /'learning-paths': \['#overview', 'after'/);
  const main = learningPaths.slice(learningPaths.indexOf('<main'), learningPaths.indexOf('</main>'));
  assert.ok(main.lastIndexOf('<section class="lp-door-panel"') < main.indexOf('id="overview"'), 'the overview must be the last section in main');
});

test('page copy is plain and craft rules hold', () => {
  const visible = learningPaths.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(visible, /[–—]/);
  assert.doesNotMatch(visible, /Work family|Baseline|overlay|shared delivery practice|Read this first/i);
  assert.doesNotMatch(learningPathsCss, /transition:[^;]*\b(?:all|height|width|padding|margin|top|left)\b/);
  assert.match(learningPathsCss, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(learningPathsCss, /\.lp-door:active,[\s\S]*?\{\s*transform: scale\(0\.97\);/);
  assert.match(learningPathsCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.lp-door-panel\.lp-enter \.lp-panel-inner\s*\{\s*animation: none;/);
  assert.match(learningPathsCss, /\.lp-door:focus-visible/);
  const hoverOutside = learningPathsCss.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}\n/, '');
  assert.doesNotMatch(hoverOutside, /\.lp-[a-z-]+:hover/);
});
