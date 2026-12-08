'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const HTTPS_URL = /^https:\/\/[^\s"'<>]+$/;
const MARKERS = {
  views: ['<!-- GENERATED:HOME-VIEWS:START -->', '<!-- GENERATED:HOME-VIEWS:END -->'],
  sponsors: ['<!-- GENERATED:HOME-SPONSORS:START -->', '<!-- GENERATED:HOME-SPONSORS:END -->'],
  pitch: ['<!-- GENERATED:SPONSOR-VIEWS:START -->', '<!-- GENERATED:SPONSOR-VIEWS:END -->'],
};

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatCount(value) {
  return Number(value).toLocaleString('en-US');
}

function compactCount(value) {
  if (value >= 1e6) return `${(value / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}K`;
  return String(value);
}

function readPageViews(file = path.join(__dirname, 'stats.json')) {
  if (!fs.existsSync(file)) return null;
  const stats = JSON.parse(fs.readFileSync(file, 'utf8'));
  const views = stats.pageViewsAllTime;
  const updated = stats.pageViewsAllTimeUpdated;
  if (!Number.isSafeInteger(views) || views <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(updated || '')) return null;
  return { views, updated };
}

function renderViews(data, className, indent) {
  if (!data) return '';
  const exact = `${formatCount(data.views)} page views, all time, as of ${data.updated}`;
  return `${indent}<p class="${className}"><abbr title="${escapeHtml(exact)}">${compactCount(data.views)}</abbr> <span>page views, all time</span> <small>as of ${escapeHtml(data.updated)}</small></p>`;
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

function renderSponsorCard(sponsor) {
  const width = sponsor.width ? ` width="${sponsor.width}"` : '';
  const image = (src, className) => `<img${className ? ` class="${className}"` : ''} src="${escapeHtml(src)}" alt=""${width} loading="lazy" decoding="async">`;
  const logos = sponsor.logoDark
    ? image(sponsor.logo, 'home-sponsor-logo-light') + image(sponsor.logoDark, 'home-sponsor-logo-dark')
    : image(sponsor.logo, '');
  return [
    `          <a class="home-sponsor-card" href="${escapeHtml(sponsor.url)}" target="_blank" rel="sponsored noopener">`,
    `            <span class="home-sponsor-logo">${logos}</span>`,
    `            <span class="home-sponsor-text"><span class="home-sponsor-name">${escapeHtml(sponsor.name)}</span> <span class="home-sponsor-line">${escapeHtml(sponsor.description)}</span></span>`,
    `          </a>`,
  ].join('\n');
}

function renderHomeSponsors(markdown) {
  return parseSponsors(markdown).map(renderSponsorCard).concat([
    `          <a class="home-sponsor-slot" href="sponsors.html">Your logo here <span aria-hidden="true">·</span> Become a sponsor <span aria-hidden="true">→</span></a>`,
  ]).join('\n');
}

function replaceBetween(source, [start, end], content, file) {
  const from = source.indexOf(start);
  const to = source.indexOf(end);
  if (from < 0 || to < from) throw new Error(`${file} is missing ${start}`);
  const lineStart = source.lastIndexOf('\n', to) + 1;
  return `${source.slice(0, from + start.length)}\n${content ? `${content}\n` : ''}${source.slice(lineStart)}`;
}

function syncHomeProof({ siteDir = __dirname, root = ROOT, views = readPageViews(path.join(siteDir, 'stats.json')) } = {}) {
  const markdown = fs.readFileSync(path.join(root, 'SPONSORS.md'), 'utf8');
  const pages = {
    'index.html': html => replaceBetween(
      replaceBetween(html, MARKERS.views, renderViews(views, 'home-views reveal', '      '), 'index.html'),
      MARKERS.sponsors, renderHomeSponsors(markdown), 'index.html'),
    'sponsors.html': html => replaceBetween(html, MARKERS.pitch, renderViews(views, 'sponsor-views', '      '), 'sponsors.html'),
  };
  for (const [name, render] of Object.entries(pages)) {
    const file = path.join(siteDir, name);
    const before = fs.readFileSync(file, 'utf8');
    const after = render(before);
    if (after === before) continue;
    fs.writeFileSync(file, after, 'utf8');
    console.log(`   synced page views and sponsors in ${name}`);
  }
  return views;
}

module.exports = {
  MARKERS,
  compactCount,
  formatCount,
  parseSponsors,
  readPageViews,
  renderHomeSponsors,
  renderViews,
  syncHomeProof,
};
