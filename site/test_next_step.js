const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');

const PHASES = [
  { id: 0, name: 'Setup', lessons: [
    { name: 'Dev Environment', url: 'https://github.com/x/tree/main/phases/00-setup-and-tooling/01-dev-environment/' },
    { name: 'Python Environments', url: 'https://github.com/x/tree/main/phases/00-setup-and-tooling/06-python-environments/' },
  ] },
  { id: 2, name: 'ML', lessons: [
    { name: 'What Is Machine Learning', url: 'https://github.com/x/tree/main/phases/02-ml-fundamentals/01-what-is-machine-learning/' },
    { name: 'Linear Regression', url: 'https://github.com/x/tree/main/phases/02-ml-fundamentals/02-linear-regression/' },
    { name: 'Logistic Regression', url: 'https://github.com/x/tree/main/phases/02-ml-fundamentals/03-logistic-regression/' },
  ] },
];

function load(seed = {}) {
  const storage = new Map(Object.entries(seed).map(([key, value]) => [key, JSON.stringify(value)]));
  let now = 1000;
  const context = {
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); },
      removeItem(key) { storage.delete(key); },
    },
    Date: { now: () => (now += 1000) },
    PHASES,
    addEventListener() {},
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['progress.js', 'start-guide.js', 'next-step.js']) {
    vm.runInContext(read(name), context, { filename: name });
  }
  return { progress: context.AIFSProgress, start: context.AIFSStart, next: context.AIFSNextStep };
}

const level = (value, extra = {}) => ({ 'aifs:start-level': { level: value, at: 1, ...extra } });

test('a builder can persist the tools and MCP goal and finish on its project', () => {
  const { start, next, progress } = load(level('builder'));
  assert.equal(start.setGoal('tools-mcp'), true);
  assert.equal(start.getGoal(), 'tools-mcp');
  const goal = start.goalById('tools-mcp');
  for (const lessonPath of goal.lessons) {
    assert.equal(next.step().path, lessonPath);
    progress.markLessonComplete(lessonPath);
  }
  assert.equal(next.step().path, goal.project);
});

test('a learner with no level gets no step', () => {
  const { next } = load();
  assert.equal(next.step(), null);
});

test('a new learner gets the first open beginner lesson with title and minutes', () => {
  const { next, progress } = load(level('new'));
  const first = next.step();
  assert.equal(first.path, 'phases/02-ml-fundamentals/01-what-is-machine-learning');
  assert.equal(first.title, 'What Is Machine Learning');
  assert.equal(first.minutes, 45);
  assert.match(first.href, /^lesson\?path=phases%2F02-ml-fundamentals%2F01-what-is-machine-learning$/);
  progress.markLessonComplete(first.path);
  assert.equal(next.step().path, 'phases/01-math-foundations/01-linear-algebra-intuition');
});

test('a builder placement step takes its title from PHASES and skips a completed lesson', () => {
  const placement = { 'aifs:placement': { start: 'phases/02-ml-fundamentals/02-linear-regression', phase: 2, known: [], at: 1 } };
  const { next, progress } = load({ ...level('builder'), ...placement });
  const step = next.step();
  assert.equal(step.title, 'Linear Regression');
  assert.equal(step.minutes, 90);
  progress.markLessonComplete('phases/02-ml-fundamentals/02-linear-regression');
  const after = next.step();
  assert.equal(after.path, 'phases/02-ml-fundamentals/03-logistic-regression');
  assert.equal(after.title, 'Logistic Regression');
  assert.equal(after.minutes, null);
});

test('a builder without a goal or placement is sent to pick one', () => {
  const { next } = load(level('builder'));
  const step = next.step();
  assert.equal(step.path, null);
  assert.equal(step.href, 'learning-paths.html');
});

test('an advanced learner resumes the last visited lesson, or opens the catalog', () => {
  const { next, progress } = load(level('advanced'));
  assert.equal(next.step().href, 'catalog.html');
  progress.recordVisit('phases/00-setup-and-tooling/06-python-environments');
  const resumed = next.step();
  assert.equal(resumed.path, 'phases/00-setup-and-tooling/06-python-environments');
  assert.equal(resumed.title, 'Python Environments');
  progress.markLessonComplete('phases/00-setup-and-tooling/06-python-environments');
  assert.equal(next.step().path, 'phases/02-ml-fundamentals/01-what-is-machine-learning');
});

test('titles fall back to the lesson slug when the index has no entry', () => {
  const { next, start } = load();
  assert.equal(next.titleFromSlug('phases/09-x/04-kv-cache-basics'), 'Kv cache basics');
  assert.equal(next.lessonTitle('phases/09-x/04-kv-cache-basics', start, []), 'Kv cache basics');
});

test('home and lesson pages load the next-step runtime with cache keys', () => {
  for (const page of ['index.html', 'lesson.html']) {
    const html = read(page);
    const progressAt = html.indexOf('<script src="progress.js?v=');
    const startAt = html.indexOf('<script src="start-guide.js?v=');
    const nextAt = html.indexOf('<script src="next-step.js?v=');
    assert.ok(progressAt > 0 && startAt > progressAt && nextAt > startAt, `${page} loads scripts out of order`);
    assert.match(html, /<link rel="stylesheet" href="next-step\.css\?v=[a-z0-9]+">/);
  }
  assert.match(read('index.html'), /id="homeNextStep"/);
  assert.match(read('lesson.html'), /This lesson needs your own computer\. First time\? Set it up with /);
});

test('choosing the same level again keeps the saved goal', () => {
  const { start, next } = load();
  start.setLevel('builder');
  start.setGoal('rag');
  start.setLevel('builder');
  assert.equal(start.getGoal(), 'rag');
  assert.equal(next.step().path, start.goalById('rag').lessons[0]);
});

test('a builder goal or a finished placement makes the learner a builder', () => {
  for (const level of ['new', 'advanced']) {
    const { start, next } = load();
    start.setLevel(level);
    start.setGoal('agent');
    assert.equal(start.getLevel(), 'builder');
    assert.equal(next.step().path, start.goalById('agent').lessons[0]);
  }
  assert.match(read('placement.js'), /if \(Start\.setLevel\) Start\.setLevel\('builder'\);/);
});

test('advanced resume only offers phase lessons', () => {
  const { progress, start, next } = load();
  start.setLevel('advanced');
  progress.recordVisit('phases/02-ml-fundamentals/02-linear-regression');
  progress.recordVisit('certifications/claude/lessons/01-certification-strategy');
  assert.equal(progress.lastVisited(), 'certifications/claude/lessons/01-certification-strategy');
  assert.equal(next.step().path, 'phases/02-ml-fundamentals/02-linear-regression');
});

test('a card removed from the page stops listening for progress changes', () => {
  const { progress, start, next } = load();
  start.setLevel('new');
  let draws = 0;
  const doc = { createElement: () => fake() };
  function fake() {
    return {
      ownerDocument: doc,
      isConnected: true,
      hidden: false,
      className: '',
      textContent: '',
      classList: { add() {}, remove() {}, toggle() {} },
      appendChild(child) { return child; },
      setAttribute() {},
      removeAttribute() {},
    };
  }
  const el = fake();
  next.render(el, { onRender() { draws += 1; } });
  progress.recordVisit('phases/02-ml-fundamentals/01-what-is-machine-learning');
  const before = draws;
  assert.ok(before > 0);
  el.isConnected = false;
  progress.recordVisit('phases/02-ml-fundamentals/02-linear-regression');
  progress.recordVisit('phases/02-ml-fundamentals/03-logistic-regression');
  assert.equal(draws, before);
});
