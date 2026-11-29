#!/usr/bin/env node
'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], ...options }).trim();
}

function deepen() {
  try {
    if (git(['rev-parse', '--is-shallow-repository']) !== 'true') return 'complete';
    git(['fetch', '--quiet', '--unshallow', '--filter=blob:none', 'origin'], { timeout: 120000 });
    return git(['rev-parse', '--is-shallow-repository']) === 'true' ? 'shallow' : 'deepened';
  } catch {
    return 'shallow';
  }
}

if (require.main === module) {
  const state = deepen();
  console.log(state === 'shallow'
    ? 'git history: shallow clone and the full history could not be fetched; pages are built without last-modified dates'
    : `git history: ${state}`);
}

module.exports = { deepen };
