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

const latestByRoot = new Map();

function pathDates(root = ROOT) {
  if (latestByRoot.has(root)) return latestByRoot.get(root);
  const dates = new Map();
  const today = new Date().toISOString().slice(0, 10);
  try {
    const git = args => execFileSync('git', args, {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 512 * 1024 * 1024, env: { ...process.env, TZ: 'UTC' },
    });
    if (git(['rev-parse', '--is-shallow-repository']).trim() === 'false') {
      let date = '';
      for (const line of git(['-c', 'core.quotePath=false', 'log', '--no-renames', '--name-only', '--date=format-local:%Y-%m-%d', '--format=%x01%cd']).split('\n')) {
        if (line.charCodeAt(0) === 1) {
          date = line.slice(1).trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) date = '';
          continue;
        }
        if (!date || !line) continue;
        for (let name = line; name; name = name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : '') {
          if ((dates.get(name) || '') >= date) break;
          dates.set(name, date);
        }
      }
    }
  } catch {
    dates.clear();
  }
  const latest = (...paths) => paths.flat().map(name => dates.get(String(name || '').replace(/\/+$/, '')) || '').sort().pop() || '';
  latestByRoot.set(root, latest);
  return latest;
}

function headingDates(file, slugOf, root = ROOT) {
  const dates = new Map();
  const today = new Date().toISOString().slice(0, 10);
  try {
    const git = args => execFileSync('git', args, {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 512 * 1024 * 1024, env: { ...process.env, TZ: 'UTC' },
    });
    if (git(['rev-parse', '--is-shallow-repository']).trim() !== 'false') return dates;
    let slug = '';
    let date = '';
    for (const line of git(['blame', '--line-porcelain', 'HEAD', '--', file]).split('\n')) {
      if (line.startsWith('committer-time ')) {
        date = new Date(Number(line.slice(15)) * 1000).toISOString().slice(0, 10);
        continue;
      }
      if (line[0] !== '\t') continue;
      const heading = /^(#{1,3})\s+(.+?)\s*$/.exec(line.slice(1));
      if (heading) slug = heading[1] === '###' ? slugOf(heading[2]) : '';
      if (slug && date <= today && (dates.get(slug) || '') < date) dates.set(slug, date);
    }
  } catch {
    dates.clear();
  }
  return dates;
}

module.exports = { lessonDates, pathDates, headingDates };
