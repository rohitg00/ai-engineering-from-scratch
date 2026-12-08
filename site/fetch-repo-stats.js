#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const REPOSITORY = 'rohitg00/ai-engineering-from-scratch';
const OUTPUT_PATH = path.join(__dirname, 'repo-stats.json');
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

function githubHeaders(token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'aifs-site-build' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function getJson(fetchImpl, url, headers, timeoutMs) {
  const response = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs), redirect: 'error' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function countHumanContributors(pages) {
  return pages.flat().filter(contributor => contributor && contributor.type === 'User').length;
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

async function collectRepoStats({ fetchImpl = globalThis.fetch, token = process.env.GITHUB_TOKEN, timeoutMs = 8000, today = new Date() } = {}) {
  const headers = githubHeaders(token);
  const repo = await getJson(fetchImpl, `https://api.github.com/repos/${REPOSITORY}`, headers, timeoutMs);
  const pages = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await getJson(fetchImpl, `https://api.github.com/repos/${REPOSITORY}/contributors?per_page=${PAGE_SIZE}&page=${page}`, headers, timeoutMs);
    if (!Array.isArray(batch)) throw new Error('contributors response is not a list');
    pages.push(batch);
    if (batch.length < PAGE_SIZE) break;
  }
  const stats = {
    repository: REPOSITORY,
    stars: repo.stargazers_count,
    forks: repo.forks_count,
    contributors: countHumanContributors(pages),
    fetched: today.toISOString().slice(0, 10),
    source: 'GitHub REST API: repos and contributors endpoints; contributors counts GitHub user accounts and excludes bots',
  };
  if (![stats.stars, stats.forks, stats.contributors].every(isCount)) throw new Error('GitHub returned a non-numeric count');
  return stats;
}

async function main() {
  try {
    const stats = await collectRepoStats();
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(stats, null, 2) + '\n', 'utf8');
    console.log(`repo-stats.json: ${stats.stars} stars, ${stats.forks} forks, ${stats.contributors} contributors`);
  } catch (error) {
    console.warn(`repo-stats.json: GitHub counts unavailable (${error.message}); keeping the last fetched snapshot`);
  }
}

if (require.main === module) main();

module.exports = { collectRepoStats, countHumanContributors, OUTPUT_PATH, REPOSITORY };
