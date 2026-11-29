'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LESSON_DOCS = ['phases/*/*/docs/en.md', 'certifications/*/lessons/*/docs/en.md'];

function parseLog(log) {
  const dates = new Map();
  for (const record of String(log || '').split('\0')) {
    const [date, ...files] = record.split('\n').map(line => line.trim()).filter(Boolean);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) continue;
    for (const file of files) {
      const lesson = file.replace(/\/docs\/en\.md$/, '');
      if (lesson !== file && !dates.has(lesson)) dates.set(lesson, date);
    }
  }
  return dates;
}

function lessonDates(root = ROOT) {
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
  try {
    if (git(['rev-parse', '--is-shallow-repository']).trim() !== 'false') return new Map();
    return parseLog(git(['log', '--format=%x00%cs', '--name-only', '--', ...LESSON_DOCS]));
  } catch {
    return new Map();
  }
}

module.exports = { parseLog, lessonDates };
