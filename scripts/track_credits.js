#!/usr/bin/env node
'use strict';

const fs = require('node:fs/promises');
const { loadCredits } = require('../site/build-credits');
const { parseHttps, slugify } = require('../site/landscape-rules');

const SOURCES = [
  { name: 'Awesome Startup Credits', category: 'credits', url: 'https://raw.githubusercontent.com/dakshshah96/awesome-startup-credits/master/README.md' },
  { name: 'Open Source Maintainer Programs', category: 'oss', url: 'https://raw.githubusercontent.com/pransh15/open-source-programs/main/README.md' },
  { name: 'Developer Ambassador Programs', category: 'ambassador', url: 'https://raw.githubusercontent.com/geshan/developer-ambassador-programs/master/README.md' },
  { name: 'free-for.dev', url: 'https://raw.githubusercontent.com/ripienaar/free-for-dev/master/README.md' },
];
const CATEGORIES = { credits: 'Credits', oss: 'OSS', ambassador: 'Ambassador' };
const USER_AGENT = 'AIFS-Free-Credits-Tracker/1.0 (+https://aiengineeringfromscratch.com/free-credits)';
const DAY_MS = 86_400_000;
const AMBASSADOR = /\b(?:ambass[ae]dors?|champions?|captains?|heroes|supernovas|developer[-\s]+experts?|community[-\s]+builders?|campus[-\s]+(?:experts?|leaders?)|student[-\s]+ambassadors?)\b/i;
const OPEN_SOURCE_OFFER = /\b(?:(?:free|credits?|grants?|sponsorships?|perks?|discounts?)[^.!?]{0,36}\b(?:for|to)[-\s]+(?:(?:qualifying|eligible)[-\s]+)?(?:open[-\s]+source|oss|foss)|(?:open[-\s]+source|oss|foss)[-\s]+(?:credits?|program|grants?|sponsorships?|perks?))\b/i;
const CREDIT_OFFER = /\b(?:(?:cloud|cloud[-\s]+computing|ai|api|compute|hosting|developer|free|startup|platform|usage|promotional)[-\s]+credits?|(?:for[-\s]+startups|startup[-\s]+(?:program|grant|accelerator)))\b/i;

function cleanUrl(value) {
  const url = parseHttps(value);
  if (!url || url.port) return null;
  url.search = '';
  url.hash = '';
  return url;
}

function normalizeUrl(value) {
  const url = cleanUrl(value);
  if (!url) return null;
  url.hostname = url.hostname.replace(/^www\./, '').replace(/\.$/, '');
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.href.replace(/\/$/, '');
}

function inferCategory(text) {
  if (AMBASSADOR.test(text)) return 'ambassador';
  if (OPEN_SOURCE_OFFER.test(text)) return 'oss';
  return CREDIT_OFFER.test(text) || /\$[\d,.]+[kmb]?\s+(?:in\s+)?credits?\b/i.test(text) ? 'credits' : null;
}

function parseMarkdownEntry(line) {
  const start = /^\s*(?:[-*+]|\d+[.)]|\|)\s*(?:\*\*|__)?\[/.exec(line);
  if (!start) return null;
  let depth = 1;
  for (let i = start[0].length; i < line.length; i++) {
    if (line[i] === '\\') i++;
    else if (line[i] === '[') depth++;
    else if (line[i] === ']' && --depth === 0) {
      const destination = /^\(<?(https:\/\/[^\s<>)]+)>?(?:\s+["'][^"']*["'])?\)(.*)$/i.exec(line.slice(i + 1));
      return destination && [line.slice(start[0].length, i).replace(/\\([\[\]])/g, '$1'), destination[1], destination[2]];
    }
  }
  return null;
}

function parseMarkdownCandidates(markdown, { name: source = '', category } = {}) {
  const candidates = [];
  const headings = [];
  let fence = null;
  for (const line of markdown.split(/\r?\n/)) {
    const fenced = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fenced) {
      if (!fence) fence = fenced[1];
      else if (fenced[1][0] === fence[0] && fenced[1].length >= fence.length && !fenced[2].trim()) fence = null;
      continue;
    }
    if (fence) continue;
    const heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      while (headings.length && headings.at(-1).level >= heading[1].length) headings.pop();
      headings.push({ level: heading[1].length, text: heading[2].replace(/!?\[[^\]]*\]\([^)]*\)/g, '').trim() });
      continue;
    }
    const entry = parseMarkdownEntry(line);
    if (!entry) continue;
    const [rawName, rawUrl, tail] = entry;
    const url = cleanUrl(rawUrl)?.href;
    const name = rawName.replace(/[`*_]/g, '').trim();
    const slug = slugify(name);
    if (!url || !slug) continue;
    const summary = tail.replace(/^\s*(?:\*\*|__)?\s*[-–—:|]?\s*/, '').replace(/\s*\|\s*$/, '').trim();
    const section = headings.map(item => item.text).join(' / ');
    if (/\b(?:discontinued|archived|expired|defunct|unverified)\b/i.test(section)) continue;
    const kind = inferCategory([name, url, summary].join(' '));
    if (kind && (!category || category === kind)) candidates.push({ name, slug, url, summary, category: kind, source });
  }
  return candidates;
}

function dedupeCandidates(candidates, programs) {
  const urls = new Set();
  const slugs = new Set();
  function slugKeys(entry, url) {
    const host = new URL(url).hostname;
    return [entry.slug, entry.name].filter(Boolean).map(slug => host + '/' + slugify(slug));
  }
  function remember(entry, url) {
    if (!url) return;
    urls.add(url);
    for (const key of slugKeys(entry, url)) slugs.add(key);
  }
  for (const program of programs) remember(program, normalizeUrl(program.url));
  return candidates.filter(candidate => {
    const url = normalizeUrl(candidate.url);
    if (!url || urls.has(url) || slugKeys(candidate, url).some(key => slugs.has(key))) return false;
    remember(candidate, url);
    return true;
  });
}

function findStaleAndExpired(programs, today = new Date().toISOString().slice(0, 10)) {
  const cutoff = Date.parse(today) - 90 * DAY_MS;
  return {
    expired: programs.filter(program => program.status !== 'closed' && program.deadline && program.deadline < today),
    stale: programs.filter(program => Date.parse(program.checked_on) < cutoff),
  };
}

async function mapConcurrent(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(items.length, limit) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  }));
  return results;
}

function request(fetcher, url, timeoutMs) {
  return fetcher(url, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
}

async function checkProgramLinks(programs, { fetcher = fetch, concurrency = 8, timeoutMs = 8000 } = {}) {
  return mapConcurrent(programs, concurrency, async program => {
    try {
      const response = await request(fetcher, program.url, timeoutMs);
      const status = response.status;
      if (response.body) await response.body.cancel();
      const kind = [404, 410].includes(status) ? 'dead' :
        [403, 429].includes(status) ? 'blocked' :
        response.ok ? 'ok' : 'error';
      return { program, kind, status };
    } catch (error) {
      return { program, kind: 'error', status: error.name === 'TimeoutError' ? 'Timed out' : 'Request failed' };
    }
  });
}

async function discoverPrograms(programs, { fetcher = fetch, sources = SOURCES, timeoutMs = 8000 } = {}) {
  const results = await mapConcurrent(sources, 4, async source => {
    try {
      const response = await request(fetcher, source.url, timeoutMs);
      if (!response.ok) {
        if (response.body) await response.body.cancel();
        return { error: `${source.name}: HTTP ${response.status}` };
      }
      return { candidates: parseMarkdownCandidates(await response.text(), source) };
    } catch (error) {
      return { error: `${source.name}: ${error.name === 'TimeoutError' ? 'timed out' : 'request failed'}` };
    }
  });
  return {
    candidates: dedupeCandidates(results.flatMap(result => result.candidates || []), programs),
    sourceErrors: results.map(result => result.error).filter(Boolean),
  };
}

function markdownText(value) {
  return String(value).replace(/\s+/g, ' ').replace(/[&<>"'@`*_[\]\\]/g, char => `&#${char.charCodeAt(0)};`);
}

function listingLink(entry) {
  const url = cleanUrl(entry.url);
  return url ? `[${markdownText(entry.name)}](<${url.href}>)` : markdownText(entry.name);
}

function reportList(lines, entries, render, empty = 'None.') {
  lines.push('');
  if (entries.length) {
    for (const entry of entries) lines.push(render(entry));
  } else lines.push(empty);
  lines.push('');
}

function formatReport({ today, candidates = [], links = [], expired = [], stale = [], sourceErrors = [], checkLinks = true, discover = true }) {
  const dead = links.filter(link => link.kind === 'dead');
  const blocked = links.filter(link => link.kind === 'blocked');
  const errors = links.filter(link => link.kind === 'error');
  const hasFindings = candidates.length || dead.length || errors.length || expired.length || stale.length || sourceErrors.length;
  const lines = ['# Free credits weekly tracker', '', `Checked ${today} UTC. Candidates are leads, not verified listings; confirm the software-building benefit, eligibility and application process on the provider's official program page before adding one.`, '',
    hasFindings ? 'Findings to review.' : 'No actionable findings.', '', '## New Candidates'];
  for (const [category, label] of Object.entries(CATEGORIES)) {
    const entries = candidates.filter(candidate => candidate.category === category);
    lines.push('', `### ${label} (${entries.length})`);
    reportList(lines, entries, candidate => `- ${listingLink(candidate)} — source: ${markdownText(candidate.source)}`, discover ? 'None.' : 'Discovery skipped.');
  }
  if (sourceErrors.length) {
    lines.push('### Discovery source errors');
    reportList(lines, sourceErrors, error => `- ${markdownText(error)}`);
  }
  lines.push('## Broken/Dead Links', '', `### Dead (404 or 410) (${dead.length})`);
  const showLink = ({ program, status }) => `- ${listingLink(program)} — ${typeof status === 'number' ? 'HTTP ' : ''}${status}`;
  reportList(lines, dead, showLink, checkLinks ? 'None.' : 'Link checks skipped.');
  if (blocked.length) {
    lines.push(`### Blocked or rate-limited (403 or 429) (${blocked.length})`);
    reportList(lines, blocked, showLink);
  }
  if (errors.length) {
    lines.push(`### Other errors (${errors.length})`);
    reportList(lines, errors, showLink);
  }
  lines.push('## Expired/Stale Listings', '', `### Deadline passed (${expired.length})`);
  reportList(lines, expired, program => `- ${listingLink(program)} — deadline ${program.deadline}`);
  lines.push(`### Checked more than 90 days ago (${stale.length})`);
  reportList(lines, stale, program => `- ${listingLink(program)} — checked ${program.checked_on}`);
  return lines.join('\n');
}

function parseArgs(args) {
  const options = { report: false, checkLinks: false, discover: false, noLinks: false, noDiscover: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--report') options.report = true;
    else if (arg === '--check-links') options.checkLinks = true;
    else if (arg === '--discover') options.discover = true;
    else if (arg === '--no-links') options.noLinks = true;
    else if (arg === '--no-discover') options.noDiscover = true;
    else if (arg === '--out' && args[i + 1] && !args[i + 1].startsWith('--')) options.out = args[++i];
    else throw new Error(`Unknown or incomplete argument: ${arg}`);
  }
  if (!options.report && (!options.checkLinks && !options.discover || options.noLinks || options.noDiscover)) {
    throw new Error('Use --check-links, --discover, or --report [--no-links] [--no-discover], optionally with --out <file>');
  }
  return {
    checkLinks: (options.report || options.checkLinks) && !options.noLinks,
    discover: (options.report || options.discover) && !options.noDiscover,
    out: options.out,
  };
}

async function main(args) {
  const { checkLinks, discover, out } = parseArgs(args);
  const { programs } = loadCredits();
  const today = new Date().toISOString().slice(0, 10);
  const [links, discovery] = await Promise.all([
    checkLinks ? checkProgramLinks(programs) : [],
    discover ? discoverPrograms(programs) : {},
  ]);
  const report = formatReport({ today, links, ...discovery, ...findStaleAndExpired(programs, today), checkLinks, discover });
  if (out) await fs.writeFile(out, report, 'utf8');
  else process.stdout.write(report);
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { checkProgramLinks, dedupeCandidates, discoverPrograms, findStaleAndExpired, formatReport, normalizeUrl, parseArgs, parseMarkdownCandidates };
