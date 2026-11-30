'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LESSON_DOCS = ['phases/*/*/docs/en.md', 'certifications/*/lessons/*/docs/en.md'];

function lessonDates(root = ROOT) {
  const git = args => execFileSync('git', args, {
    cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024, env: { ...process.env, TZ: 'UTC' },
  }).trim();
  const dates = new Map();
  const today = new Date().toISOString().slice(0, 10);
  try {
    if (git(['rev-parse', '--is-shallow-repository']) !== 'false') return dates;
    for (const file of git(['ls-files', '--', ...LESSON_DOCS]).split('\n').filter(Boolean)) {
      const date = git(['log', '-1', '--date=format-local:%Y-%m-%d', '--format=%cd', '--', file]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today) dates.set(file.replace(/\/docs\/en\.md$/, ''), date);
    }
  } catch {
    return new Map();
  }
  return dates;
}

module.exports = { lessonDates };
