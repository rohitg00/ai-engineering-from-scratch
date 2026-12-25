const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, 'progress.js'), 'utf8');
const KEY = 'aifs:progress:v2';
const LESSON = 'phases/02-ml-fundamentals/02-linear-regression';

function loadProgress(storage = new Map(), clock = { now: 1000 }) {
  const context = {
    localStorage: {
      getItem(key) { return storage.has(key) ? storage.get(key) : null; },
      setItem(key, value) { storage.set(key, String(value)); },
      removeItem(key) { storage.delete(key); },
    },
    Date: { now: () => clock.now },
    window: { addEventListener() {} },
  };
  vm.runInNewContext(SOURCE, context, { filename: path.join(__dirname, 'progress.js') });
  return { api: context.window.AIFSProgress, storage, clock };
}

function stored(storage) {
  return JSON.parse(storage.get(KEY)).lessons[LESSON];
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test('a checkpoint keeps its source after the page loads again', () => {
  const first = loadProgress();
  first.api.setCheckpoint(LESSON, 'ran', true, 'browser');
  assert.deepEqual(plain(first.api.getLessonProgress(LESSON).checkpointSources), { ran: 'browser' });
  assert.deepEqual(stored(first.storage).checkpointSources, { ran: 'browser' });

  const second = loadProgress(first.storage);
  const lesson = second.api.getLessonProgress(LESSON);
  assert.equal(lesson.checkpoints.ranAt, 1000);
  assert.equal(lesson.checkpointSources.ran, 'browser');
});

test('a caller that passes three arguments marks the checkpoint and stores no source', () => {
  const { api, storage } = loadProgress();
  api.setCheckpoint(LESSON, 'ran', true);
  api.setCheckpoint(LESSON, 'read', true);
  assert.ok(api.getLessonProgress(LESSON).checkpoints.ranAt);
  assert.deepEqual(plain(api.getLessonProgress(LESSON).checkpointSources), {});
  assert.deepEqual(stored(storage).checkpointSources, {});
  assert.deepEqual(Object.keys(stored(storage).checkpoints), ['readAt', 'builtAt', 'ranAt', 'evidenceAt']);
});

test('a browser run after a mark by hand records the browser and keeps the first time', () => {
  const { api, clock } = loadProgress();
  api.toggleCheckpoint(LESSON, 'ran');
  assert.equal(api.getLessonProgress(LESSON).checkpointSources.ran, undefined);
  clock.now = 5000;
  api.setCheckpoint(LESSON, 'ran', true, 'browser');
  assert.equal(api.getLessonProgress(LESSON).checkpoints.ranAt, 1000);
  assert.equal(api.getLessonProgress(LESSON).checkpointSources.ran, 'browser');
  api.setCheckpoint(LESSON, 'ran', true);
  assert.equal(api.getLessonProgress(LESSON).checkpointSources.ran, 'browser');
});

test('unmarking clears the source and a new mark by hand has none', () => {
  const { api, storage } = loadProgress();
  api.setCheckpoint(LESSON, 'ran', true, 'browser');
  api.toggleCheckpoint(LESSON, 'ran');
  assert.equal(api.getLessonProgress(LESSON).checkpoints.ranAt, null);
  assert.deepEqual(stored(storage).checkpointSources, {});
  api.toggleCheckpoint(LESSON, 'ran');
  assert.ok(api.getLessonProgress(LESSON).checkpoints.ranAt);
  assert.deepEqual(stored(storage).checkpointSources, {});

  api.setCheckpoint(LESSON, 'ran', true, 'browser');
  api.setCheckpoint(LESSON, 'ran', false);
  assert.deepEqual(stored(storage).checkpointSources, {});
});

test('progress stored before sources existed reads as no source', () => {
  const old = { schemaVersion: 2, lessons: { [LESSON]: { answers: {}, quizPassedAt: null, checkpoints: { readAt: 10, builtAt: null, ranAt: 20, evidenceAt: null }, completedAt: null, completionSource: '', visitedAt: 5 } }, updatedAt: 20 };
  const { api, storage } = loadProgress(new Map([[KEY, JSON.stringify(old)]]));
  const lesson = api.getLessonProgress(LESSON);
  assert.equal(lesson.checkpoints.ranAt, 20);
  assert.deepEqual(plain(lesson.checkpointSources), {});
  api.setCheckpoint(LESSON, 'ran', true, 'browser');
  assert.equal(stored(storage).checkpoints.ranAt, 20);
  assert.equal(stored(storage).checkpoints.readAt, 10);
  assert.equal(stored(storage).checkpointSources.ran, 'browser');

  const legacy = loadProgress(new Map([['aifs:progress:v1', JSON.stringify({ lessons: { [LESSON]: { completedAt: 200, visitedAt: 50 } } })]]));
  assert.deepEqual(plain(legacy.api.getLessonProgress(LESSON).checkpointSources), {});
});

test('a source with no checkpoint, an unknown name or a value that is not text is dropped', () => {
  const state = { schemaVersion: 2, lessons: { [LESSON]: { checkpoints: { readAt: 10, ranAt: null, builtAt: 30, evidenceAt: 40 }, checkpointSources: { ran: 'browser', read: 7, built: '  ' + 'x'.repeat(90), bogus: 'browser', evidence: ['browser'] } } }, updatedAt: 1 };
  const { api } = loadProgress(new Map([[KEY, JSON.stringify(state)]]));
  assert.deepEqual(plain(api.getLessonProgress(LESSON).checkpointSources), { built: 'x'.repeat(40) });
  assert.deepEqual(plain(api.getLessonProgress('phases/00-setup-and-tooling/04-apis-and-keys').checkpointSources), {});
});

test('a new source notifies listeners once and an equal call does not write', () => {
  const { api, storage } = loadProgress();
  let calls = 0;
  api.onChange(() => { calls += 1; });
  api.setCheckpoint(LESSON, 'ran', true, 'browser');
  assert.equal(calls, 1);
  const before = storage.get(KEY);
  api.setCheckpoint(LESSON, 'ran', true, 'browser');
  api.setCheckpoint(LESSON, 'ran', true);
  assert.equal(calls, 1);
  assert.equal(storage.get(KEY), before);
  api.setCheckpoint(LESSON, 'nothing', true, 'browser');
  api.setCheckpoint('', 'ran', true, 'browser');
  assert.equal(calls, 1);
});

test('the lesson page and the full screen page write the source and the lesson page reads it', () => {
  const lesson = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const page = fs.readFileSync(path.join(__dirname, 'playground.html'), 'utf8');
  assert.match(lesson, /window\.AIFSProgress\.setCheckpoint\(lessonPath, 'ran', true, 'browser'\);/);
  assert.match(page, /window\.AIFSProgress\.setCheckpoint\(path, 'ran', true, 'browser'\)/);
  assert.match(lesson, /progress\.checkpointSources\.ran === 'browser'/);
  assert.doesNotMatch(lesson, /ranInBrowser = true/);
});

test('lastVisited returns the lesson with the newest visit, or null before any visit', () => {
  const { api, clock } = loadProgress();
  assert.equal(api.lastVisited(), null);
  api.recordVisit('phases/01-math-foundations/01-linear-algebra-intuition');
  clock.now = 3000;
  api.recordVisit(LESSON);
  clock.now = 4000;
  api.markLessonComplete('phases/03-deep-learning-core/01-the-perceptron');
  assert.equal(api.lastVisited(), LESSON);
  clock.now = 5000;
  api.recordVisit('phases/01-math-foundations/01-linear-algebra-intuition');
  assert.equal(api.lastVisited(), 'phases/01-math-foundations/01-linear-algebra-intuition');
});
