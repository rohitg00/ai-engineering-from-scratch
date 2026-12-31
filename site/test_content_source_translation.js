'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const LESSON = 'phases/00-setup-and-tooling/01-dev-environment';
const BRANCH = 'https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/translations/i18n';

globalThis.window = { location: { hostname: 'localhost' } };
require('./content-source.js');
const { translationUrl } = globalThis.window.AIFSContentSource;

test('a local preview reads the checked-out translated lesson', () => {
  assert.equal(translationUrl('fa', LESSON), `../i18n/fa/${LESSON}/docs/fa.md`);
});

test('a deployed page still reads the translations branch', () => {
  globalThis.window.location.hostname = 'aiengineeringfromscratch.com';
  assert.equal(translationUrl('fa', LESSON), `${BRANCH}/fa/${LESSON}/docs/fa.md`);
});

test('the language and lesson path cannot escape the i18n tree', () => {
  globalThis.window.location.hostname = 'localhost';
  assert.equal(translationUrl('fa', '../../etc'), '../i18n/fa/etc/docs/fa.md');
});

test('the Persian environment quiz preserves its schema and answer positions', () => {
  const root = path.join(__dirname, '..');
  const relative = 'phases/00-setup-and-tooling/01-dev-environment/quiz.json';
  const english = JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
  const persian = JSON.parse(fs.readFileSync(path.join(root, 'i18n/fa', relative), 'utf8'));
  assert.equal(persian.questions.length, english.questions.length);
  persian.questions.forEach((question, index) => {
    assert.equal(question.stage, english.questions[index].stage);
    assert.equal(question.correct, english.questions[index].correct);
    assert.equal(question.options.length, english.questions[index].options.length);
  });
  assert.match(persian.questions[0].question, /محیط مجازی/);
  assert.match(persian.questions[0].options[1], /وابستگی‌ها/);
  assert.match(persian.questions[1].question, /CUDA/);
  const parallel = english.questions[1].options.findIndex((option) => /parallel matrix math/.test(option));
  assert.ok(parallel >= 0);
  assert.match(persian.questions[1].options[parallel], /موازی/);
  assert.equal(persian.questions[1].correct, parallel);
});
