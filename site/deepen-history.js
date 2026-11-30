#!/usr/bin/env node
'use strict';

const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options }).trim();
}

function reason(error) {
  return String((error && error.stderr) || (error && error.message) || error).trim().split('\n').pop().slice(0, 200);
}

function publicRemote(env = process.env) {
  const owner = env.VERCEL_GIT_REPO_OWNER;
  const repo = env.VERCEL_GIT_REPO_SLUG;
  if (env.VERCEL_GIT_PROVIDER !== 'github' || !/^[\w.-]+$/.test(owner || '') || !/^[\w.-]+$/.test(repo || '')) return '';
  return `https://github.com/${owner}/${repo}.git`;
}

function remotes(env = process.env) {
  let configured = [];
  try { configured = git(['remote']).split('\n').filter(Boolean); } catch { configured = []; }
  const names = configured.includes('origin') ? ['origin'] : [];
  const url = publicRemote(env);
  if (url) {
    try {
      git(['remote', 'add', 'history', url]);
      names.push('history');
    } catch {
      if (configured.includes('history')) names.push('history');
    }
  }
  return names;
}

function deepen(env = process.env) {
  const errors = [];
  try {
    if (git(['rev-parse', '--is-shallow-repository']) !== 'true') return { state: 'complete', errors };
  } catch (error) {
    return { state: 'shallow', errors: [reason(error)] };
  }
  for (const remote of remotes(env)) {
    try {
      git(['fetch', '--quiet', '--unshallow', '--filter=blob:none', remote], { timeout: 120000 });
      if (git(['rev-parse', '--is-shallow-repository']) === 'false') return { state: 'deepened', errors };
    } catch (error) {
      errors.push(`${remote}: ${reason(error)}`);
    }
  }
  if (!errors.length) errors.push('no remote to fetch from');
  return { state: 'shallow', errors };
}

if (require.main === module) {
  const { state, errors } = deepen();
  console.log(state === 'shallow'
    ? `git history: shallow clone and the full history could not be fetched (${errors.join('; ')}); pages are built without last-modified dates`
    : `git history: ${state}`);
}

module.exports = { deepen, publicRemote };
