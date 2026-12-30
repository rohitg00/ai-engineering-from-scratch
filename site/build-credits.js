#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const rules = require('./landscape-rules.js');
const { logoProblems: imageProblems } = require('./build-landscape');
const { SITE_HEADER, breadcrumbJsonLd, longDate } = require('./build-hubs');
const { versionHtml } = require('./version-assets');
const { agentFrontMatter } = require('../lib/agent-search');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const SITE_NAME = 'AI Engineering from Scratch';
const AUTHOR = 'Rohit Ghumare';
const REPO = 'https://github.com/rohitg00/ai-engineering-from-scratch';
const REPO_ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(REPO_ROOT, 'credits', 'programs.json');
const LOGO_DIR = path.join(__dirname, 'logos', 'credits');
const LOGO_WEB_PATH = '/logos/credits';
const HREF = '/free-credits';
const CANONICAL = `${ORIGIN}${HREF}`;
const HTML_FILE = 'hubs/index/free-credits.html';
const MARKDOWN_FILE = 'agent-pages/free-credits/index.md';
const IMAGE = `${ORIGIN}/og/page/free-credits.png`;
const TITLE = 'Free Credits and Programs for Builders';
const HEADING = 'Free credits for builders';
const DESCRIPTION = 'Find free cloud, AI and developer tool credits, plus ambassador, partner and open-source programs. Every listing is checked against the provider\'s own page.';
const SUGGEST_URL = `${REPO}/issues/new?template=free-credits.yml&title=Free+credits%3A+`;
const REPORT_URL = `${REPO}/issues/new?template=free-credits-report.yml&title=Free+credits+fix%3A+`;
const REPORT_ASK = 'Spotted a wrong or outdated listing?';
const DATA_URL = `${REPO}/blob/main/credits/programs.json`;
const CONFIRM = 'Terms change often. Confirm the amount and the rules on the provider\'s page before you apply.';
const DISCLOSURE = 'There are no affiliate or referral links on this page. Logos only identify each provider next to its own listing; a listing does not mean the provider endorses this site, or the reverse. Know a program that belongs here?';
const SUBTITLE = 'Credits, perks and programs for startups, developers, open-source maintainers and researchers, each checked against the provider\'s own page.';
const METHOD = [
  'We include programs whose official terms confirm a concrete benefit for software builders, eligibility rules and a way to apply.',
  'We read the provider\'s own program page and record the offer, the rules, how to apply and any deadline in the page\'s own terms.',
  'An amount appears as "up to" only when the page says "up to". When the page names no amount, the listing says so.',
  'A program that has ended, or whose deadline has passed, moves to the bottom with a Closed label.',
];
const METHOD_DATA = 'Every listing carries the date it was checked. The data is in';
const MAX_LOGO_BYTES = 20 * 1024;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const TRACKING_PARAM = /^(?:ref|refer|referrer|referral|ref_src|ref_id|via|aff|affiliate|aff_id|partner|promo|source|src|campaign|utm_[a-z_]+|gclid|fbclid|msclkid|mc_[a-z]+|_hs[a-z]+|igshid)$/i;
const STATUSES = ['open', 'closed', 'unclear'];
const PROGRAM_KEYS = ['slug', 'name', 'provider', 'category', 'audience', 'offer', 'summary', 'max_usd', 'access', 'eligibility', 'apply', 'deadline', 'status', 'url', 'checked_on', 'notes', 'logo'];
const REQUIRED_KEYS = PROGRAM_KEYS.filter(key => key !== 'notes');
const CATEGORIES = [
  { id: 'ai-tools', name: 'AI and developer tools', short: 'AI' },
  { id: 'cloud', name: 'Cloud and infrastructure', short: 'Cloud' },
  { id: 'other-perks', name: 'Other perks', short: 'Perks' },
  { id: 'ambassador', name: 'Ambassador programs', short: 'Ambassador' },
  { id: 'partner', name: 'Partner programs', short: 'Partner' },
  { id: 'oss', name: 'Open-source programs', short: 'OSS' },
];
const AUDIENCES = [
  { id: 'startups', name: 'Startups' },
  { id: 'open-source', name: 'Open-source maintainers' },
  { id: 'researchers', name: 'Researchers' },
  { id: 'solo-founders', name: 'Solo founders' },
  { id: 'ambassadors', name: 'Community ambassadors' },
  { id: 'partners', name: 'Partners' },
  { id: 'developers', name: 'Developers' },
];
const SORTS = [['value', 'Value'], ['name', 'Name'], ['newest', 'Newest']];
const ACCESS = { direct: 'Apply directly', investor: 'Needs an investor', invite: 'Partner or invite' };
const MAX_SUMMARY = 120;
const FONT_LINK = 'https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap';
const THEME_SCRIPT = "(function(){var r=document.documentElement,s='';try{s=localStorage.getItem('theme')||'';}catch(_){}r.setAttribute('data-theme',s||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));function i(){var e=document.getElementById('themeIcon');if(e)e.textContent=r.getAttribute('data-theme')==='light'?'N':'D';}document.addEventListener('DOMContentLoaded',function(){i();var b=document.getElementById('themeToggle');if(b)b.addEventListener('click',function(){var n=r.getAttribute('data-theme')==='light'?'dark':'light';r.setAttribute('data-theme',n);try{localStorage.setItem('theme',n);}catch(_){}i();});});})();";
const HEAD_ASSETS = '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/hubs.css">\n<link rel="stylesheet" href="/credits.css">';
const BODY_ASSETS = '<script src="/header.js" defer></script>\n<script src="/credits.js" defer></script>';
const FOOTER_LINKS = [['/landscape', 'Landscape'], ['/catalog', 'Catalog'], ['/roadmap', 'Roadmap'], ['/glossary', 'Glossary'], ['/about', 'About']];

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/&/g, '\\u0026').replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function repeated(values) {
  return values.filter((value, index) => values.indexOf(value) !== index);
}

function validDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function urlProblems(value, label, { query = false } = {}) {
  const parsed = rules.parseHttps(value);
  if (!parsed) return [`${label} must be a public https:// address`];
  const problems = [];
  for (const key of parsed.searchParams.keys()) {
    if (TRACKING_PARAM.test(key)) problems.push(`${label} carries the tracking or affiliate parameter "${key}"`);
  }
  if (!query && parsed.search) problems.push(`${label} must not carry a query string`);
  if (!query && parsed.hash) problems.push(`${label} must not carry a fragment`);
  return problems;
}

function textProblems(value, label, max) {
  if (typeof value !== 'string' || !value.trim()) return [`${label} is required`];
  if (value !== value.trim()) return [`${label} has leading or trailing spaces`];
  if (value.length > max) return [`${label} must be ${max} characters or fewer`];
  return [];
}

function fieldProblems(value, label, allowed, required) {
  const problems = [];
  for (const key of Object.keys(value)) if (!allowed.includes(key)) problems.push(`${label} has unknown field "${key}"`);
  for (const key of required) if (!(key in value)) problems.push(`${label} needs "${key}"`);
  return problems;
}

function checkedOnProblems(value, label, today) {
  if (!validDate(value)) return [`${label}.checked_on must be a YYYY-MM-DD date`];
  if (value > today) return [`${label}.checked_on ${value} is in the future`];
  return [];
}

function logoProblems(logo, label, logoDir) {
  if (logo === null) return [];
  if (!isObject(logo)) return [`${label}.logo must be null or an object with file and source`];
  const problems = fieldProblems(logo, `${label}.logo`, ['file', 'source'], []);
  if (typeof logo.file !== 'string' || !/^[a-z0-9-]+\.(?:svg|png)$/.test(logo.file)) problems.push(`${label}.logo.file must be a .svg or .png file name`);
  problems.push(...urlProblems(logo.source, `${label}.logo.source`, { query: true }));
  if (problems.length) return problems;
  const file = path.join(logoDir, logo.file);
  if (!fs.existsSync(file)) return [`${label}: logo file site/logos/credits/${logo.file} is missing`];
  const bytes = fs.readFileSync(file);
  const type = logo.file.endsWith('.svg') ? 'svg' : 'png';
  const image = imageProblems(type, bytes).map(problem => `${label}: ${problem}`);
  if (bytes.length > MAX_LOGO_BYTES) image.push(`${label}: ${type.toUpperCase()} logo is larger than ${MAX_LOGO_BYTES / 1024} KB`);
  return image;
}

function programProblems(program, index, { today, logoDir }) {
  const label = program && typeof program.slug === 'string' ? `programs.${program.slug}` : `programs[${index}]`;
  if (!isObject(program)) return [`${label} must be an object`];
  const problems = fieldProblems(program, label, PROGRAM_KEYS, REQUIRED_KEYS);
  if (problems.length) return problems;
  if (typeof program.slug !== 'string' || !SLUG.test(program.slug)) problems.push(`${label}.slug must be lowercase letters, digits and hyphens`);
  problems.push(...textProblems(program.name, `${label}.name`, 80));
  problems.push(...textProblems(program.provider, `${label}.provider`, 60));
  problems.push(...textProblems(program.offer, `${label}.offer`, 500));
  problems.push(...textProblems(program.summary, `${label}.summary`, MAX_SUMMARY));
  if (program.max_usd !== null && !(Number.isInteger(program.max_usd) && program.max_usd > 0)) problems.push(`${label}.max_usd must be null or a positive whole number of US dollars`);
  if (!Object.keys(ACCESS).includes(program.access)) problems.push(`${label}.access must be one of: ${Object.keys(ACCESS).join(', ')}`);
  problems.push(...textProblems(program.apply, `${label}.apply`, 300));
  if (program.notes !== undefined) problems.push(...textProblems(program.notes, `${label}.notes`, 500));
  if (!CATEGORIES.some(category => category.id === program.category)) problems.push(`${label}.category must be one of: ${CATEGORIES.map(category => category.id).join(', ')}`);
  if (!Array.isArray(program.audience) || !program.audience.length) problems.push(`${label}.audience must list at least one audience`);
  else {
    for (const audience of program.audience) if (!AUDIENCES.some(item => item.id === audience)) problems.push(`${label}.audience "${audience}" must be one of: ${AUDIENCES.map(item => item.id).join(', ')}`);
    if (new Set(program.audience).size !== program.audience.length) problems.push(`${label}.audience lists an audience twice`);
  }
  if (!Array.isArray(program.eligibility) || !program.eligibility.length) problems.push(`${label}.eligibility must list at least one rule`);
  else program.eligibility.forEach((item, at) => problems.push(...textProblems(item, `${label}.eligibility[${at}]`, 240)));
  if (program.deadline !== null && !validDate(program.deadline)) problems.push(`${label}.deadline must be null or a YYYY-MM-DD date`);
  if (!STATUSES.includes(program.status)) problems.push(`${label}.status must be one of: ${STATUSES.join(', ')}`);
  problems.push(...urlProblems(program.url, `${label}.url`));
  problems.push(...checkedOnProblems(program.checked_on, label, today));
  problems.push(...logoProblems(program.logo, label, logoDir));
  return problems;
}

function validateCredits(data, { today = todayIso(), logoDir = LOGO_DIR } = {}) {
  if (!isObject(data)) return ['programs.json must hold an object'];
  const problems = fieldProblems(data, 'programs.json', ['programs'], []);
  if (!Array.isArray(data.programs) || !data.programs.length) return problems.concat('programs.json needs a nonempty "programs" list');
  data.programs.forEach((program, index) => problems.push(...programProblems(program, index, { today, logoDir })));
  for (const slug of repeated(data.programs.map(program => program && program.slug))) problems.push(`programs: slug "${slug}" is listed twice`);
  for (const url of repeated(data.programs.map(program => program && program.url))) problems.push(`programs: ${url} is listed twice`);
  const used = new Set(data.programs.map(program => program && program.logo && program.logo.file).filter(Boolean));
  if (fs.existsSync(logoDir)) {
    for (const file of fs.readdirSync(logoDir)) {
      if (!file.startsWith('.') && !used.has(file)) problems.push(`site/logos/credits/${file}: no program uses this logo`);
    }
  }
  return problems;
}

function loadCredits(file = DATA_FILE) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function effectiveStatus(program, today) {
  if (program.status === 'closed') return { closed: true, label: 'Closed', tone: 'closed' };
  if (program.deadline && program.deadline < today) return { closed: true, label: 'Deadline passed', tone: 'closed' };
  if (program.status === 'unclear') return { closed: false, label: 'Status not confirmed', tone: 'unclear' };
  if (program.deadline) return { closed: false, label: `Open until ${longDate(program.deadline)}`, tone: 'deadline' };
  return { closed: false, label: 'Open', tone: 'open' };
}

function byName(a, b) {
  return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
}

function arrange(data, today) {
  const programs = data.programs.map(program => ({ ...program, state: effectiveStatus(program, today) })).sort(byValue);
  const open = programs.filter(program => !program.state.closed);
  const closed = programs.filter(program => program.state.closed);
  const dates = data.programs.map(program => program.checked_on).sort();
  const confirmed = open.filter(program => !unconfirmed(program));
  const total = confirmed.reduce((sum, program) => sum + (program.max_usd || 0), 0);
  const top = confirmed.reduce((best, program) => Math.max(best, program.max_usd || 0), 0);
  const counted = confirmed.filter(program => program.max_usd).length;
  const direct = open.filter(program => program.access === 'direct').length;
  const newest = dates[dates.length - 1];
  const lapsed = data.programs.filter(program => program.deadline && program.deadline < today).map(program => dayAfter(program.deadline));
  const modified = lapsed.concat(newest).filter(date => date <= today).sort().pop() || newest;
  return { programs: open.concat(closed), open, closed, total, top, counted, direct, oldest: dates[0], newest, modified };
}

function dayAfter(date) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function byValue(a, b) {
  return ((b.max_usd || 0) - (a.max_usd || 0)) || byName(a, b);
}

function money(value) {
  const short = (amount, unit) => `$${Number.isInteger(amount) ? amount : amount.toFixed(1).replace(/\.0$/, '')}${unit}`;
  if (value >= 1e6) return short(Math.round(value / 1e5) / 10, 'M');
  if (value >= 1e3) return short(Math.round(value / 100) / 10, 'K');
  return `$${value}`;
}

function audienceNames(ids) {
  return AUDIENCES.filter(audience => ids.includes(audience.id)).map(audience => audience.name);
}

function categoryName(id) {
  return CATEGORIES.find(category => category.id === id).name;
}

function checkedText(view) {
  return view.oldest === view.newest ? `Last checked ${longDate(view.newest)}` : `Checked between ${longDate(view.oldest)} and ${longDate(view.newest)}`;
}

function captionText(view) {
  return `in free credits across ${view.programs.length} programs`;
}

function basisText(view) {
  return `The sum of the stated maximums of the ${view.counted} confirmed programs that name an amount, free plan time included at the provider's own value, not an amount any one company gets · ${checkedText(view)}`;
}

function monogram(provider) {
  const words = provider.replace(/[^A-Za-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
}

function logoHtml(program) {
  if (!program.logo) return `<span class="cr-logo cr-mono" aria-hidden="true">${escapeHtml(monogram(program.provider))}</span>`;
  return `<img class="cr-logo" src="${LOGO_WEB_PATH}/${escapeHtml(program.logo.file)}" alt="" width="32" height="32" loading="lazy" decoding="async">`;
}

function deadlineText(program) {
  return program.deadline ? longDate(program.deadline) : 'None stated on the page';
}

function accessText(program) {
  return program.state.closed ? program.state.label : ACCESS[program.access];
}

function unconfirmed(program) {
  return program.state.tone === 'unclear';
}

function valueText(program) {
  return program.max_usd ? money(program.max_usd) : 'Not stated';
}

function detailHtml(program) {
  const facts = [
    ['What you get', escapeHtml(program.offer)],
    ['Who qualifies', `<ul>${program.eligibility.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`],
    ['For', escapeHtml(audienceNames(program.audience).join(', '))],
    ['How to apply', escapeHtml(program.apply)],
    ['Deadline', program.deadline ? `<time datetime="${program.deadline}">${longDate(program.deadline)}</time>` : escapeHtml(deadlineText(program))],
    ['Status', escapeHtml(program.state.label)],
  ].concat(program.notes ? [['Note', escapeHtml(program.notes)]] : []);
  return `<tr class="cr-detail" id="detail-${program.slug}"><td colspan="4"><div class="cr-detail-in">`
    + `<dl class="cr-facts">${facts.map(([term, value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl>`
    + `<div class="cr-detail-foot"><p class="cr-checked">Checked <time datetime="${program.checked_on}">${longDate(program.checked_on)}</time></p>`
    + `<p><a class="cr-apply" href="${escapeHtml(program.url)}" target="_blank" rel="noopener">Apply on ${escapeHtml(program.provider)}<span class="sr-only cr-sr"> (opens in a new tab)</span></a></p></div>`
    + `</div></td></tr>`;
}

function rowHtml(program) {
  const access = program.state.closed ? 'closed' : program.access;
  return `<tbody class="cr-item" id="program-${program.slug}" data-name="${escapeHtml(program.name.toLowerCase())}" data-category="${program.category}" data-category-name="${escapeHtml(categoryName(program.category))}" data-audience="${program.audience.join(' ')}" data-access="${access}" data-value="${program.max_usd || 0}" data-checked="${program.checked_on}"${program.state.closed ? ' data-closed' : ''}>`
    + `<tr class="cr-row"><th scope="row" class="cr-co"><div class="cr-co-in">${logoHtml(program)}<span class="cr-names"><span class="cr-provider">${escapeHtml(program.provider)}</span> <span class="cr-program">${escapeHtml(program.name)}</span></span>`
    + `<button type="button" class="cr-toggle" aria-expanded="false" aria-controls="detail-${program.slug}" hidden><span class="sr-only cr-sr">Details for ${escapeHtml(program.name)}</span></button></div></th>`
    + `<td class="cr-offer">${escapeHtml(program.summary)}</td>`
    + `<td class="cr-access"><span class="cr-access-${access}">${escapeHtml(accessText(program))}</span>${unconfirmed(program) ? ' <span class="cr-unconfirmed">Status not confirmed</span>' : ''}</td>`
    + `<td class="cr-num${program.max_usd ? '' : ' cr-none'}">${valueText(program)}</td></tr>`
    + detailHtml(program)
    + `</tbody>`;
}

function chipsHtml(view) {
  const count = id => view.programs.filter(program => program.category === id || (id === 'oss' && program.audience.includes('open-source'))).length;
  const chip = (id, label, total, pressed) => `<button type="button" class="cr-chip" data-category="${id}" aria-pressed="${pressed}">${escapeHtml(label)} <span class="cr-chip-count">${total}</span></button>`;
  return `<div class="cr-chips" role="group" aria-label="Category">${chip('', 'All', view.programs.length, true)}`
    + CATEGORIES.filter(category => count(category.id)).map(category => chip(category.id, category.short, count(category.id), false)).join('') + `</div>`;
}

function toolsHtml(view) {
  return `<div class="cr-tools" id="creditsTools" role="search" aria-label="Filter programs" hidden>`
    + `<div class="cr-search"><label for="creditsSearch" class="sr-only cr-sr">Search programs</label><input id="creditsSearch" type="search" autocomplete="off" placeholder="Search programs"><kbd aria-hidden="true">/</kbd></div>`
    + `<button type="button" class="cr-chip cr-direct" id="creditsDirect" aria-pressed="false">No investor needed</button>`
    + chipsHtml(view)
    + `<div class="cr-sort"><label class="sr-only cr-sr" for="creditsSort">Sort programs</label><select id="creditsSort">${SORTS.map(([value, label]) => `<option value="${value}">Sort: ${label}</option>`).join('')}</select></div>`
    + `</div><p class="cr-count" id="creditsCount" role="status" aria-live="polite"></p>`;
}

function tableHtml(view) {
  return `<table class="cr-table" id="creditsTable"><caption class="sr-only cr-sr">Free credits and programs for builders</caption>`
    + `<thead><tr><th scope="col">Company</th><th scope="col">Offer</th><th scope="col">Access</th><th scope="col" class="cr-num">Up to</th></tr></thead>`
    + view.programs.map(rowHtml).join('')
    + `<tbody class="cr-empty" id="creditsEmpty" data-markdown-ignore hidden><tr><td colspan="4">No programs match these filters.</td></tr></tbody></table>`;
}

function notesHtml() {
  return `<section class="cr-notes" aria-labelledby="about-this-list"><h2 id="about-this-list">About this list</h2><p>${CONFIRM}</p>`
    + `<ul>${METHOD.map(item => `<li>${item}</li>`).join('')}<li>${METHOD_DATA} <a href="${DATA_URL}" target="_blank" rel="noopener">credits/programs.json</a>.</li></ul>`
    + `<p>${DISCLOSURE} <a href="${escapeHtml(SUGGEST_URL)}" target="_blank" rel="noopener">Suggest a program on GitHub</a>. ${REPORT_ASK} <a href="${escapeHtml(REPORT_URL)}" target="_blank" rel="noopener">Report a problem on GitHub</a>.</p></section>`;
}

function footer() {
  const links = FOOTER_LINKS.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join('');
  return `<footer class="site-footer"><div class="container"><div class="footer-inner"><p>${SITE_NAME} · open source · free forever.</p><nav class="footer-links" aria-label="Site">${links}<a href="${REPO}" target="_blank" rel="noopener">GitHub</a></nav></div></div></footer>`;
}

function breadcrumbHtml(items) {
  return `<nav class="hub-breadcrumb" aria-label="Breadcrumb"><ol>${items.map((item, index) => (index === items.length - 1
    ? `<li><span aria-current="page">${escapeHtml(item.name)}</span></li>`
    : `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.name)}</a></li>`)).join('')}</ol></nav>`;
}

function jsonLd(view, crumbs) {
  const url = CANONICAL;
  return [
    {
      '@type': 'CollectionPage',
      '@id': `${url}#page`,
      name: TITLE,
      description: DESCRIPTION,
      url,
      inLanguage: 'en',
      dateModified: view.modified,
      isAccessibleForFree: true,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${ORIGIN}/` },
      mainEntity: {
        '@type': 'ItemList',
        name: HEADING,
        numberOfItems: view.programs.length,
        itemListElement: view.programs.map((program, index) => ({ '@type': 'ListItem', position: index + 1, name: `${program.name} (${program.provider})`, url: program.url })),
      },
    },
    { '@id': `${url}#breadcrumb`, ...breadcrumbJsonLd(crumbs) },
  ];
}

function pageHtml(data, { today, assets }) {
  const view = arrange(data, today);
  const crumbs = [{ name: 'Home', href: '/' }, { name: 'Free credits', href: HREF }];
  const main = `<main id="main" class="hub-page cr-page"><div class="container cr-wrap">${breadcrumbHtml(crumbs)}`
    + `<header class="cr-head"><h1>${HEADING}</h1><p class="cr-sub">${SUBTITLE}</p>`
    + `<div class="cr-hero"><div class="cr-stat"><p class="cr-total">${money(view.total)}</p><p class="cr-caption">${escapeHtml(captionText(view))}</p><p class="cr-basis">${escapeHtml(basisText(view))}</p></div>`
    + `<div class="cr-side"><ul class="cr-figures"><li><strong>${view.programs.length}</strong> programs</li><li><strong>${view.direct}</strong> apply directly</li><li>top offer <strong>${money(view.top)}</strong></li></ul>`
    + `<div class="cr-actions"><a class="cr-suggest" href="${escapeHtml(SUGGEST_URL)}" target="_blank" rel="noopener">Suggest a program<span class="sr-only cr-sr"> on GitHub (opens in a new tab)</span></a>`
    + `<a class="cr-report" href="${escapeHtml(REPORT_URL)}" target="_blank" rel="noopener">Report a problem<span class="sr-only cr-sr"> on GitHub (opens in a new tab)</span></a></div></div></div></header>`
    + toolsHtml(view)
    + tableHtml(view)
    + notesHtml()
    + `</div></main>`;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="/">
<title>${escapeHtml(TITLE)}</title>
<meta name="description" content="${escapeHtml(DESCRIPTION)}">
<meta name="author" content="${AUTHOR}">
<link rel="canonical" href="${CANONICAL}">
<meta property="og:title" content="${escapeHtml(TITLE)}">
<meta property="og:description" content="${escapeHtml(DESCRIPTION)}">
<meta property="og:image" content="${IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${SITE_NAME}">
<meta property="og:url" content="${CANONICAL}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(TITLE)}">
<meta name="twitter:description" content="${escapeHtml(DESCRIPTION)}">
<meta name="twitter:image" content="${IMAGE}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONT_LINK}" rel="stylesheet">
${assets.head}
<script>${THEME_SCRIPT}</script>
<script type="application/ld+json">${jsonForHtml({ '@context': 'https://schema.org', '@graph': jsonLd(view, crumbs) })}</script>
</head>
<body>
<a href="${HREF}#main" class="skip-link">Skip to content</a>
${SITE_HEADER}
${main}
${footer()}
${assets.body}
<script defer src="https://va.vercel-scripts.com/v1/script.js"></script>
</body>
</html>
`;
}

function cell(value) {
  return String(value).replace(/\s*[\r\n]+\s*/g, ' ').replace(/\|/g, '\\|');
}

function markdownUrl(url) {
  return new URL(url).href.replace(/\(/g, '%28').replace(/\)/g, '%29');
}

function programMarkdown(program) {
  const lines = [`### ${program.provider}: ${program.name}`, '',
    `- What you get: ${program.offer}`,
    '- Who qualifies:',
    ...program.eligibility.map(item => `  - ${item}`),
    `- For: ${audienceNames(program.audience).join(', ')}`,
    `- How to apply: ${program.apply}`,
    `- Deadline: ${deadlineText(program)}`,
    `- Status: ${program.state.label}`];
  if (program.notes) lines.push(`- Note: ${program.notes}`);
  lines.push(`- Checked: ${longDate(program.checked_on)}`, `- [Apply on ${program.provider}](${markdownUrl(program.url)})`);
  return lines.join('\n');
}

function pageMarkdown(data, { today }) {
  const view = arrange(data, today);
  const lines = [`${agentFrontMatter()}# ${HEADING}`, '', `Canonical page: ${CANONICAL}`, `Last checked: ${view.newest}`, '',
    SUBTITLE, '',
    `**${money(view.total)}** ${captionText(view)}. ${basisText(view)}.`, '',
    `${view.programs.length} programs · ${view.direct} apply directly · top offer ${money(view.top)} · [Suggest a program on GitHub](${SUGGEST_URL}) · [Report a problem on GitHub](${REPORT_URL})`, '',
    '| Company | Offer | Access | Up to |', '| --- | --- | --- | --- |',
    ...view.programs.map(program => `| **${cell(program.provider)}** ${cell(program.name)} | ${cell(program.summary)} | ${cell(accessText(program))}${unconfirmed(program) ? ' (status not confirmed)' : ''} | ${valueText(program)} |`),
    '', '## Details'];
  for (const program of view.programs) lines.push('', programMarkdown(program));
  lines.push('', '## About this list', '', CONFIRM, '',
    ...METHOD.map(item => `- ${item}`),
    `- ${METHOD_DATA} [credits/programs.json](${DATA_URL}).`, '',
    `${DISCLOSURE} [Suggest a program on GitHub](${SUGGEST_URL}). ${REPORT_ASK} [Report a problem on GitHub](${REPORT_URL}).`);
  lines.push('', `[AI Engineering Landscape](${ORIGIN}/landscape) | [Course catalog](${ORIGIN}/catalog) | [Curriculum index](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function buildCredits({ data = loadCredits(), siteDir = __dirname, version = true, today = todayIso(), logoDir = LOGO_DIR } = {}) {
  const problems = validateCredits(data, { today, logoDir });
  if (problems.length) throw new Error(`credits/programs.json has problems:\n  ${problems.join('\n  ')}`);
  const assets = version ? { head: versionHtml(HEAD_ASSETS, siteDir), body: versionHtml(BODY_ASSETS, siteDir) } : { head: HEAD_ASSETS, body: BODY_ASSETS };
  const view = arrange(data, today);
  const files = new Map([[HTML_FILE, pageHtml(data, { today, assets })], [MARKDOWN_FILE, pageMarkdown(data, { today })]]);
  return { files, page: { href: HREF, lastmod: view.modified, count: view.programs.length, open: view.open.length }, view };
}

function writeCredits(options = {}) {
  const siteDir = options.siteDir || __dirname;
  const built = buildCredits(options);
  for (const [file, body] of built.files) {
    fs.mkdirSync(path.dirname(path.join(siteDir, file)), { recursive: true });
    fs.writeFileSync(path.join(siteDir, file), body, 'utf8');
  }
  return built;
}

function syncMenuTotal(view = arrange(loadCredits(), todayIso()), siteDir = __dirname) {
  const total = money(view.total);
  const file = path.join(siteDir, 'header.js');
  if (!fs.existsSync(file)) return total;
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(/var FREE_CREDITS_TOTAL = '[^']*';/, `var FREE_CREDITS_TOTAL = '${total}';`);
  if (after !== before) fs.writeFileSync(file, after, 'utf8');
  return total;
}

function main(argv) {
  if (argv.includes('--check')) {
    const problems = validateCredits(loadCredits());
    for (const problem of problems) console.error(`  ${problem}`);
    console.log(problems.length ? `credits/programs.json: ${problems.length} problems` : 'credits/programs.json: ok');
    return problems.length ? 1 : 0;
  }
  const built = writeCredits();
  console.log(`Wrote ${HTML_FILE} and ${MARKDOWN_FILE} with ${built.page.count} programs`);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { syncMenuTotal, CATEGORIES, AUDIENCES, ACCESS, HREF, HTML_FILE, MARKDOWN_FILE, LOGO_DIR, validateCredits, loadCredits, effectiveStatus, money, buildCredits, writeCredits, pageHtml, pageMarkdown };
