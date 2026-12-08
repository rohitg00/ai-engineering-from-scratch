'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { programmingLanguages } = require('./course-facts.js');

const ROOT = path.join(__dirname, '..');
const REPO_STATS_PATH = path.join(__dirname, 'repo-stats.json');
const REPO_URL = 'https://github.com/rohitg00/ai-engineering-from-scratch';
const HTTPS_URL = /^https:\/\/[^\s"'<>]+$/;
const MARKERS = {
  proof: ['<!-- GENERATED:HOME-PROOF:START -->', '<!-- GENERATED:HOME-PROOF:END -->'],
  sponsors: ['<!-- GENERATED:HOME-SPONSORS:START -->', '<!-- GENERATED:HOME-SPONSORS:END -->'],
  pitch: ['<!-- GENERATED:SPONSOR-PROOF:START -->', '<!-- GENERATED:SPONSOR-PROOF:END -->'],
};

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatCount(value) {
  return Number(value).toLocaleString('en-US');
}

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function readRepoStats(file = REPO_STATS_PATH) {
  if (!fs.existsSync(file)) return null;
  const stats = JSON.parse(fs.readFileSync(file, 'utf8'));
  const valid = ['stars', 'forks', 'contributors'].every(key => isCount(stats[key])) && /^\d{4}-\d{2}-\d{2}$/.test(stats.fetched || '');
  return valid ? stats : null;
}

function quizQuestionCount(root = ROOT) {
  const phases = path.join(root, 'phases');
  let total = 0;
  for (const phase of fs.readdirSync(phases, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
    for (const lesson of fs.readdirSync(path.join(phases, phase.name), { withFileTypes: true }).filter(entry => entry.isDirectory())) {
      const file = path.join(phases, phase.name, lesson.name, 'quiz.json');
      if (!fs.existsSync(file)) continue;
      const quiz = JSON.parse(fs.readFileSync(file, 'utf8'));
      const questions = Array.isArray(quiz) ? quiz : quiz.questions;
      if (Array.isArray(questions)) total += questions.length;
    }
  }
  return total;
}

function proofStats({ lessons, phases, manuals, root = ROOT, repo = readRepoStats() }) {
  const stats = [];
  if (repo) {
    stats.push(
      { key: 'stars', value: repo.stars, label: 'GitHub stars', href: `${REPO_URL}/stargazers` },
      { key: 'forks', value: repo.forks, label: 'forks', href: `${REPO_URL}/forks` },
      { key: 'contributors', value: repo.contributors, label: 'contributors', href: `${REPO_URL}/graphs/contributors` },
    );
  }
  stats.push(
    { key: 'lessons', value: lessons, label: 'lessons', href: 'catalog.html' },
    { key: 'phases', value: phases, label: 'phases', href: 'index.html#contents' },
    { key: 'languages', value: programmingLanguages(root).length, label: 'code languages', href: 'catalog.html' },
    { key: 'quiz-questions', value: quizQuestionCount(root), label: 'quiz questions', href: 'catalog.html' },
    { key: 'manuals', value: manuals, label: 'manuals', href: 'manuals.html' },
  );
  return stats;
}

function renderProofItems(stats, indent = '          ') {
  return stats.map(stat => {
    const external = /^https:/.test(stat.href) ? ' target="_blank" rel="noopener"' : '';
    return `${indent}<li><a class="proof-pill" href="${escapeHtml(stat.href)}"${external}><strong data-proof="${stat.key}">${formatCount(stat.value)}</strong> <span>${escapeHtml(stat.label)}</span></a></li>`;
  }).join('\n');
}

function markdownSection(markdown, heading) {
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex(line => line.trim() === `## ${heading}`);
  if (start < 0) return [];
  const end = lines.findIndex((line, index) => index > start && /^## /.test(line));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

function tableRows(lines) {
  return lines
    .map(line => line.trim())
    .filter(line => /^\|.*\|$/.test(line))
    .slice(2)
    .map(line => line.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()));
}

function attribute(tag, name) {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(tag || '');
  return match ? match[1] : '';
}

function parseSponsors(markdown) {
  return tableRows(markdownSection(markdown, 'Sponsor')).map(([cell, description]) => {
    const anchor = /<a\b[^>]*>/.exec(cell || '');
    const image = /<img\b[^>]*>/.exec(cell || '');
    const source = /<source\b[^>]*media="\(prefers-color-scheme: dark\)"[^>]*>/.exec(cell || '');
    const sponsor = {
      name: attribute(image && image[0], 'alt'),
      url: attribute(anchor && anchor[0], 'href'),
      logo: attribute(image && image[0], 'src'),
      logoDark: attribute(source && source[0], 'srcset'),
      width: Number(attribute(image && image[0], 'width')) || 0,
      description: String(description || '').trim(),
    };
    if (!sponsor.name || !HTTPS_URL.test(sponsor.url) || !HTTPS_URL.test(sponsor.logo)) return null;
    if (sponsor.logoDark && !HTTPS_URL.test(sponsor.logoDark)) sponsor.logoDark = '';
    return sponsor;
  }).filter(Boolean);
}

function parseTiers(markdown) {
  return tableRows(markdownSection(markdown, 'Tier ladder')).map(([name, price, term, perks]) => ({
    name: String(name || '').replace(/\*\*/g, '').trim(),
    price: String(price || '').trim(),
    term: String(term || '').trim(),
    perks: String(perks || '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim(),
  })).filter(tier => tier.name && /^\$[\d,]+$/.test(tier.price));
}

function logoTiers(tiers) {
  return tiers.filter(tier => /\blogo\b/i.test(tier.perks)).reverse();
}

function headlinePerk(perks) {
  return perks.split(/\s+\+\s+|,\s+/)[0];
}

function renderSponsorCard(sponsor) {
  const width = sponsor.width ? ` width="${sponsor.width}"` : '';
  const dark = sponsor.logoDark
    ? `<img class="home-sponsor-logo-dark" src="${escapeHtml(sponsor.logoDark)}" alt=""${width} loading="lazy" decoding="async">`
    : '';
  const lightClass = sponsor.logoDark ? ' class="home-sponsor-logo-light"' : '';
  return [
    `            <li class="home-sponsor-cell">`,
    `              <a class="home-sponsor-card" href="${escapeHtml(sponsor.url)}" target="_blank" rel="sponsored noopener">`,
    `                <span class="home-sponsor-logo"><img${lightClass} src="${escapeHtml(sponsor.logo)}" alt=""${width} loading="lazy" decoding="async">${dark}</span>`,
    `                <span class="home-sponsor-name">${escapeHtml(sponsor.name)}</span>`,
    `                <span class="home-sponsor-line">${escapeHtml(sponsor.description)}</span>`,
    `              </a>`,
    `            </li>`,
  ].join('\n');
}

function isCapped(tier) {
  return /\bmax\s+1\b/i.test(tier.term);
}

function renderTierCard(tier) {
  const term = `${tier.term.charAt(0).toUpperCase()}${tier.term.slice(1)}.`;
  const [modifier, name, line] = isCapped(tier)
    ? ['tier', headlinePerk(tier.perks), `${term} See the tier ladder.`]
    : ['open', 'Your logo here', `${headlinePerk(tier.perks)}. ${term}`];
  return [
    `            <li class="home-sponsor-cell">`,
    `              <a class="home-sponsor-card home-sponsor-card--${modifier}" href="sponsors.html#tier-ladder">`,
    `                <span class="home-sponsor-tier">${escapeHtml(tier.name)}<span class="home-sponsor-price">${escapeHtml(tier.price)}/mo</span></span>`,
    `                <span class="home-sponsor-name">${escapeHtml(name)}</span>`,
    `                <span class="home-sponsor-line">${escapeHtml(line)}</span>`,
    `              </a>`,
    `            </li>`,
  ].join('\n');
}

function renderHomeSponsors(markdown) {
  const cells = parseSponsors(markdown).map(renderSponsorCard)
    .concat(logoTiers(parseTiers(markdown)).map(renderTierCard));
  cells.push([
    `            <li class="home-sponsor-cell">`,
    `              <a class="home-sponsor-card home-sponsor-card--cta" href="sponsors.html">`,
    `                <span class="home-sponsor-tier">Sponsor the course</span>`,
    `                <span class="home-sponsor-name">Want your logo here?</span>`,
    `                <span class="home-sponsor-line">Become a sponsor <span aria-hidden="true">→</span></span>`,
    `              </a>`,
    `            </li>`,
  ].join('\n'));
  return cells.join('\n');
}

function renderSponsorPitch(stats, markdown, repo) {
  const tiers = logoTiers(parseTiers(markdown)).reverse();
  const asOf = repo ? `<p class="sponsor-proof-note">GitHub counts from the GitHub API on ${escapeHtml(repo.fetched)}. Course counts come from the repository at build time.</p>` : '';
  return [
    `        <ul class="sponsor-proof-pills" aria-label="Reach and course size">`,
    renderProofItems(stats, '          '),
    `        </ul>`,
    asOf ? `        ${asOf}` : '',
    `        <ul class="sponsor-proof-tiers">`,
    tiers.map(tier => `          <li><strong>${escapeHtml(tier.name)}</strong> <span class="sponsor-proof-price">${escapeHtml(tier.price)}/mo</span> ${escapeHtml(headlinePerk(tier.perks))}.</li>`).join('\n'),
    `        </ul>`,
  ].filter(Boolean).join('\n');
}

function replaceBetween(source, [start, end], content, file) {
  const from = source.indexOf(start);
  const to = source.indexOf(end);
  if (from < 0 || to < from) throw new Error(`${file} is missing ${start}`);
  const lineStart = source.lastIndexOf('\n', to) + 1;
  return `${source.slice(0, from + start.length)}\n${content}\n${source.slice(lineStart)}`;
}

function syncHomeProof({ lessons, phases, manuals, siteDir = __dirname, root = ROOT, repo = readRepoStats(path.join(siteDir, 'repo-stats.json')) }) {
  const markdown = fs.readFileSync(path.join(root, 'SPONSORS.md'), 'utf8');
  const stats = proofStats({ lessons, phases, manuals, root, repo });
  const pages = {
    'index.html': html => {
      const withProof = replaceBetween(html, MARKERS.proof, renderProofItems(stats), 'index.html');
      const withSponsors = replaceBetween(withProof, MARKERS.sponsors, renderHomeSponsors(markdown), 'index.html');
      return repo
        ? withSponsors.replace(/(<span class="home-sponsors-reach" data-proof="stars">)[^<]*(<\/span>)/, `$1${formatCount(repo.stars)} GitHub stars$2`)
        : withSponsors;
    },
    'sponsors.html': html => replaceBetween(html, MARKERS.pitch, renderSponsorPitch(stats, markdown, repo), 'sponsors.html'),
  };
  for (const [name, render] of Object.entries(pages)) {
    const file = path.join(siteDir, name);
    const before = fs.readFileSync(file, 'utf8');
    const after = render(before);
    if (after === before) continue;
    fs.writeFileSync(file, after, 'utf8');
    console.log(`   synced proof numbers and sponsors in ${name}`);
  }
  return stats;
}

module.exports = {
  isCapped,
  MARKERS,
  formatCount,
  headlinePerk,
  logoTiers,
  parseSponsors,
  parseTiers,
  proofStats,
  quizQuestionCount,
  readRepoStats,
  renderHomeSponsors,
  syncHomeProof,
};
