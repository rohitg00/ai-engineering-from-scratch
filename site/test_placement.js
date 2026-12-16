const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const Start = require('./start-guide.js');
const Placement = require('./placement.js');

const root = path.resolve(__dirname, '..');

function q(stage, correct = 0, extra = {}) {
  return { stage, question: stage + ' question ' + correct, options: ['a', 'b', 'c', 'd'], correct, explanation: 'why', ...extra };
}

test('validQuestion accepts the quiz schema and rejects broken items', () => {
  assert.equal(Placement.validQuestion(q('check', 2)), true);
  assert.equal(Placement.validQuestion(null), false);
  assert.equal(Placement.validQuestion({ question: 'x', options: 'abc', correct: 0 }), false);
  assert.equal(Placement.validQuestion({ question: 'x', options: ['a', 'b'], correct: 2 }), false);
  assert.equal(Placement.validQuestion({ question: 'x', options: ['a', 'b'], correct: -1 }), false);
  assert.equal(Placement.validQuestion({ question: 'x', options: ['a', 'b'], correct: '0' }), false);
  assert.equal(Placement.validQuestion({ question: 'x', options: ['a', 'b'], correct: 0.5 }), false);
  assert.equal(Placement.validQuestion({ question: '  ', options: ['a', 'b'], correct: 0 }), false);
  assert.equal(Placement.validQuestion({ question: 'x', options: ['a'], correct: 0 }), false);
  assert.equal(Placement.validQuestion({ q: 'x', choices: ['a', 'b'], answer: 0 }), false);
});

test('pickQuestions prefers check, then post, then the first valid items', () => {
  const full = { questions: [q('pre', 0), q('check', 1), q('check', 2), q('check', 3), q('post', 0)] };
  assert.deepEqual(Placement.pickQuestions(full).map((x) => [x.stage, x.correct]), [['check', 1], ['check', 2]]);

  const postOnly = [q('pre', 0), q('pre', 1), q('post', 2), q('post', 3)];
  assert.deepEqual(Placement.pickQuestions(postOnly).map((x) => [x.stage, x.correct]), [['post', 2], ['post', 3]]);

  const mixed = [q('pre', 0), q('post', 3), q('pre', 1)];
  assert.deepEqual(Placement.pickQuestions(mixed).map((x) => [x.stage, x.correct]), [['post', 3], ['pre', 0]]);

  const noStage = [{ question: 'one', options: ['a', 'b'], correct: 1 }, { question: 'two', options: ['a', 'b'], correct: 0 }, { question: 'three', options: ['a', 'b'], correct: 0 }];
  assert.deepEqual(Placement.pickQuestions(noStage).map((x) => x.question), ['one', 'two']);
});

test('pickQuestions skips invalid items and handles empty input', () => {
  const data = { questions: [{ stage: 'check', question: 'bad', options: ['a'], correct: 3 }, q('post', 1)] };
  const picked = Placement.pickQuestions(data);
  assert.equal(picked.length, 1);
  assert.equal(picked[0].stage, 'post');
  assert.deepEqual(Placement.pickQuestions(null), []);
  assert.deepEqual(Placement.pickQuestions({}), []);
  assert.deepEqual(Placement.pickQuestions({ questions: 'nope' }), []);
});

test('buildQueue keeps roadmap order and drops anchors that failed to load', () => {
  const anchors = Start.PLACEMENT.slice(0, 3);
  const quizzes = {
    [anchors[0].lesson]: { title: 'First Lesson \u2014 long subtitle', questions: [q('check', 0), q('check', 1), q('post', 2)] },
    [anchors[1].lesson]: null,
    [anchors[2].lesson]: [q('post', 0), q('post', 1)]
  };
  const queue = Placement.buildQueue(anchors, quizzes);
  assert.deepEqual(queue.items.map((item) => item.phase), [anchors[0].phase, anchors[0].phase, anchors[2].phase, anchors[2].phase]);
  assert.deepEqual(queue.dropped.map((a) => a.phase), [anchors[1].phase]);
  assert.equal(queue.titles[anchors[0].lesson], 'First Lesson');
});

test('scoreAnswers builds the answers map placementFrom expects', () => {
  const answers = Placement.scoreAnswers([
    { phase: 0, right: true },
    { phase: 0, right: true },
    { phase: 1, right: true },
    { phase: 1, right: false }
  ]);
  assert.deepEqual(answers, { 0: { right: 2, total: 2 }, 1: { right: 1, total: 2 } });
  const result = Start.placementFrom(answers);
  assert.equal(result.phase, 1);
  assert.deepEqual(result.known, [0]);
});

test('recordAnswer does not mutate its input', () => {
  const before = { 0: { right: 1, total: 1 } };
  const after = Placement.recordAnswer(before, 0, false);
  assert.deepEqual(before, { 0: { right: 1, total: 1 } });
  assert.deepEqual(after, { 0: { right: 1, total: 2 } });
});

test('early stop waits for both questions of the missed phase', () => {
  const items = [0, 0, 1, 1, 2, 2].map((phase) => ({ phase }));
  assert.equal(Placement.plannedTotal(items, {}), 6);
  let answers = Placement.recordAnswer({}, 0, true);
  assert.equal(Placement.isFinished(items, answers, 0), false);
  answers = Placement.recordAnswer(answers, 0, true);
  answers = Placement.recordAnswer(answers, 1, false);
  assert.equal(Placement.stopIndex(items, answers), 3);
  assert.equal(Placement.plannedTotal(items, answers), 4);
  assert.equal(Placement.isFinished(items, answers, 2), false);
  answers = Placement.recordAnswer(answers, 1, true);
  assert.equal(Placement.isFinished(items, answers, 3), true);
  assert.equal(Start.placementFrom(answers).phase, 1);
});

test('all right finishes on the last question and reports done', () => {
  const items = Start.PLACEMENT.flatMap((a) => [{ phase: a.phase }, { phase: a.phase }]);
  const answers = Placement.scoreAnswers(items.map((item) => ({ phase: item.phase, right: true })));
  assert.equal(Placement.isFinished(items, answers, items.length - 1), true);
  assert.equal(Placement.isFinished(items, answers, items.length - 2), false);
  assert.equal(Start.placementFrom(answers).done, true);
});

test('every placement anchor quiz yields at least two valid questions', () => {
  assert.equal(Start.PLACEMENT.length, 10);
  for (const anchor of Start.PLACEMENT) {
    const file = path.join(root, anchor.lesson, 'quiz.json');
    assert.ok(fs.existsSync(file), anchor.lesson + ' has no quiz.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const picked = Placement.pickQuestions(data);
    assert.equal(picked.length, 2, anchor.lesson + ' yields ' + picked.length + ' questions');
    for (const item of picked) assert.ok(Placement.validQuestion(item), anchor.lesson + ' picked an invalid item');
  }
});

test('sourceUrls falls back to raw GitHub outside a browser', () => {
  const urls = Placement.sourceUrls('phases/x/quiz.json');
  assert.match(urls[0], /^https:\/\/raw\.githubusercontent\.com\/rohitg00\/ai-engineering-from-scratch\/main\/phases\/x\/quiz\.json$/);
});

test('placement copy has no em dashes and no code comments', () => {
  for (const name of ['placement.js', 'placement.css']) {
    const source = fs.readFileSync(path.join(__dirname, name), 'utf8');
    assert.equal(source.includes('\u2014'), false, name + ' has an em dash');
    assert.equal(/\/\*[\s\S]*?\*\//.test(source), false, name + ' has a block comment');
    assert.equal(/(^|[^:'"])\/\/\s/m.test(source), false, name + ' has a line comment');
  }
});
