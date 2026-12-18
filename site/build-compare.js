#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const markdown = require('./lesson-markdown');
const code = require('./lib/code');
const { lessonCleanPath, glossaryLookupKey, termPath } = require('../lib/hub-routes');
const { SITE_HEADER, breadcrumbJsonLd, longDate } = require('./build-hubs');
const { versionHtml } = require('./version-assets');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const SITE_NAME = 'AI Engineering from Scratch';
const AUTHOR = 'Rohit Ghumare';
const REPO = 'https://github.com/rohitg00/ai-engineering-from-scratch';
const REPO_ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = 'compare';
const MAP_FILE = 'compare-map.json';
const INDEX_DIR = 'hubs/index';
const IMAGE = `${ORIGIN}/og/page/home.png`;
const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const FAQ_MARK = /^\{\{faq\}\}$/;
const FAQ_SLOT = 'AIEFSFAQSLOT';
const LEARN_HEADING = 'Learn it by building';
const HIDDEN_KEYS = ['phrase', 'searches', 'difficulty', 'searches_date', 'searches_source'];
const KEYS = ['slug', 'type', 'group', 'title', 'description', 'updated', 'lessons', 'sources', 'faq'].concat(HIDDEN_KEYS);
const KINDS = {
  comparison: {
    type: 'comparison',
    source: SOURCE_DIR,
    dir: 'hubs/compare',
    base: '/compare',
    crumb: 'Compare',
    kicker: 'Comparison',
    search: 'Comparison',
    id: slug => slug,
    indexTitle: 'AI Engineering Comparisons for Models, Tools and Courses',
    indexHeading: 'AI engineering comparisons',
    indexLede: 'Compare techniques, tools and courses side by side. Concept and tool pages also have runnable code for both sides. Change an input and see when your choice flips.',
    indexDescription: count => `${count} AI engineering comparisons covering RAG, fine-tuning, agents and courses. Concept and tool pages add code for both sides.`,
    picks: [
      ['rag-vs-fine-tuning', 'RAG vs fine-tuning', 'For a price that changes weekly, retrieve the latest list. For a format the model keeps getting wrong, try examples first.'],
      ['bm25-vs-vector-search', 'BM25 vs vector search', 'Search for an error code, then describe the same error in plain English. Check which method finds the fix twice.'],
      ['precision-vs-recall', 'Precision vs recall', 'Eight alerts were right. Divide by all alerts for precision or all real incidents for recall.'],
    ],
    groups: [
      { id: 'concepts', heading: 'Concepts and tools' },
      { id: 'courses', heading: 'Courses and learning paths', jump: 'Courses' },
    ],
    more: 'More comparisons',
    all: 'All comparisons',
  },
  guide: {
    type: 'guide',
    source: `${SOURCE_DIR}/guides`,
    dir: 'hubs/how-to',
    base: '/how-to',
    crumb: 'How-to guides',
    kicker: 'How-to guide',
    search: 'How-to guide',
    id: slug => slug.replace(/^how-to-(?=[a-z0-9])/, ''),
    indexTitle: 'AI Engineering How-To Guides for RAG, Agents and Coding',
    indexHeading: 'AI engineering how-to guides',
    indexLede: 'Build your first agent, debug a RAG pipeline or try an AI coding tool on a small Python change. Check the result in the linked lessons.',
    indexDescription: count => `${count} free AI engineering guides. Build a RAG pipeline, test an agent, choose a classification threshold or review a change made by an AI coding tool.`,
    picks: [
      ['build-a-rag-pipeline', 'Answer from your documents', 'Give two plans different refund deadlines. Return the right one and the passage that proves it.'],
      ['evaluate-rag', 'Debug a wrong answer', 'Replay a failed question with the correct passage. See whether to fix retrieval or generation first.'],
      ['test-an-ai-agent', 'Catch a duplicate action', 'Move a booking once. Check the calendar and count the emails your agent sent.'],
    ],
    groups: [
      { id: 'start', heading: 'Getting started', jump: 'Start' },
      { id: 'retrieval', heading: 'Retrieval and RAG', jump: 'RAG' },
      { id: 'evaluation', heading: 'Testing and evaluation', jump: 'Testing' },
      { id: 'coding-agents', heading: 'AI coding tools', jump: 'Coding tools' },
    ],
    more: 'More how-to guides',
    all: 'All how-to guides',
  },
};
const FONT_LINK = 'https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap';
const THEME_SCRIPT = "(function(){var r=document.documentElement,s='';try{s=localStorage.getItem('theme')||'';}catch(_){}r.setAttribute('data-theme',s||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));function i(){var e=document.getElementById('themeIcon');if(e)e.textContent=r.getAttribute('data-theme')==='light'?'N':'D';}document.addEventListener('DOMContentLoaded',function(){i();var b=document.getElementById('themeToggle');if(b)b.addEventListener('click',function(){var n=r.getAttribute('data-theme')==='light'?'dark':'light';r.setAttribute('data-theme',n);try{localStorage.setItem('theme',n);}catch(_){}i();});});})();";
const HEAD_ASSETS = '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/hubs.css">\n<link rel="stylesheet" href="/code.css">\n<link rel="stylesheet" href="/compare.css">';
const BODY_ASSETS = '<script src="/header.js" defer></script>\n<script src="/code-copy.js" defer></script>';
const FOOTER_LINKS = [['/compare', 'Compare'], ['/how-to', 'How-To Guides'], ['/catalog', 'Catalog'], ['/roadmap', 'Roadmap'], ['/glossary', 'Glossary'], ['/about', 'About']];

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/&/g, '\\u0026').replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function validDate(value) {
  const match = DATE.exec(String(value));
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
}

function scalar(raw, where) {
  const value = raw.trim();
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch (_) {
      throw new Error(`${where}: a double-quoted value must be one valid quoted string`);
    }
  }
  if (value === '[]') return [];
  if (/^-?\d+$/.test(value)) return Number(value);
  return value;
}

function parseSource(text, file) {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!match) throw new Error(`${file}: the file must start with front matter between --- lines`);
  const data = {};
  let key = null;
  let item = null;
  match[1].split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    const where = `${file}:${index + 2}`;
    const list = key && Array.isArray(data[key]) ? data[key] : null;
    let found = /^([a-z_]+):\s*(.*)$/.exec(line);
    if (found) {
      if (Object.prototype.hasOwnProperty.call(data, found[1])) throw new Error(`${where}: "${found[1]}" is set twice`);
      key = found[1];
      item = null;
      data[key] = found[2] === '' ? [] : scalar(found[2], where);
      return;
    }
    found = /^ {2}- ([a-z]+): (.+)$/.exec(line);
    if (found && list) {
      item = { [found[1]]: scalar(found[2], where) };
      list.push(item);
      return;
    }
    found = /^ {4}([a-z]+): (.+)$/.exec(line);
    if (found && item) {
      item[found[1]] = scalar(found[2], where);
      return;
    }
    found = /^ {2}- (.+)$/.exec(line);
    if (found && list) {
      item = null;
      list.push(scalar(found[1], where));
      return;
    }
    throw new Error(`${where}: this front matter line is not "key: value", a "  - item" or a "    key: value" inside an item`);
  });
  return { data, body: match[2].replace(/\r\n/g, '\n') };
}

function outsideFences(md, change) {
  let fence = null;
  return md.split('\n').map(line => {
    const open = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (open && open[1][0] === fence[0] && open[1].length >= fence.length) fence = null;
      return line;
    }
    if (open) {
      fence = open[1];
      return line;
    }
    return change(line);
  }).join('\n');
}

function proseLines(md) {
  const lines = [];
  outsideFences(md, line => {
    lines.push(line);
    return line;
  });
  return lines;
}

function fenceErrors(md) {
  const errors = [];
  let fence = null;
  md.split('\n').forEach((line, index) => {
    const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!open) return;
    if (fence) {
      if (open[1][0] === fence[0] && open[1].length >= fence.length && !open[2].trim()) fence = null;
      return;
    }
    fence = open[1];
    if (!open[2].trim()) errors.push(`body line ${index + 1}: a fenced code block needs a language tag`);
  });
  if (fence) errors.push('a fenced code block is not closed');
  return errors;
}

function absoluteLinks(md) {
  return outsideFences(md, line => line.replace(/\]\((\/[^)\s]*)\)/g, (_, target) => `](${ORIGIN}${target})`));
}

function localLinks(html) {
  return html.replace(/<a href="https:\/\/aiengineeringfromscratch\.com(\/[^"]*)" target="_blank" rel="noopener">/g, '<a href="$1">');
}

function renderMarkdown(md) {
  return localLinks(markdown.parseMd(absoluteLinks(md), { renderCode: code.render }));
}

function splitLead(body) {
  const lines = body.replace(/^\n+/, '').split('\n');
  const end = lines.findIndex(line => !line.trim());
  const lead = (end < 0 ? lines : lines.slice(0, end)).join(' ').trim();
  return { lead, rest: end < 0 ? '' : lines.slice(end + 1).join('\n') };
}

function lessonIndex(root) {
  const lessons = new Map();
  const phases = path.join(root, 'phases');
  if (!fs.existsSync(phases)) return lessons;
  for (const phase of fs.readdirSync(phases).sort()) {
    const dir = path.join(phases, phase);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const lesson of fs.readdirSync(dir).sort()) {
      const lessonPath = `phases/${phase}/${lesson}`;
      const href = lessonCleanPath(lessonPath);
      const doc = path.join(dir, lesson, 'docs', 'en.md');
      if (!href || !fs.existsSync(doc)) continue;
      const heading = /^#\s+(.+?)\s*$/m.exec(fs.readFileSync(doc, 'utf8'));
      if (!heading) continue;
      lessons.set(lessonPath, { path: lessonPath, href, title: heading[1].trim(), phase: Number(phase.slice(0, 2)), number: lesson.slice(0, 2), phaseSlug: phase.replace(/^\d+-/, '') });
    }
  }
  return lessons;
}

function siteRoutes(root) {
  const routes = new Set(['/']);
  const file = path.join(root, 'vercel.json');
  if (!fs.existsSync(file)) return routes;
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const rule of config.rewrites || []) if (/^\/[a-z0-9/-]+$/.test(rule.source)) routes.add(rule.source);
  for (const rule of config.routes || []) if (/^\/[a-z0-9/-]+$/.test(rule.src || '')) routes.add(rule.src);
  return routes;
}

function entryErrors(entry, context) {
  const { data, body, kind, file } = entry;
  const errors = [];
  const text = key => (typeof data[key] === 'string' ? data[key].trim() : '');
  for (const key of Object.keys(data)) if (!KEYS.includes(key)) errors.push(`unknown front matter key "${key}"`);
  if (!SLUG.test(text('slug'))) errors.push('slug must be lowercase words joined by hyphens');
  else if (text('slug') !== path.basename(file, '.md')) errors.push(`slug "${data.slug}" must match the file name`);
  if (data.type !== kind.type) errors.push(`type must be "${kind.type}" for a file in ${kind.source}/`);
  const groups = (kind.groups || []).map(group => group.id);
  if (data.group !== undefined && !groups.includes(data.group)) errors.push(groups.length ? `group must be one of: ${groups.join(', ')}` : `group is not used for a file in ${kind.source}/`);
  if (!text('title')) errors.push('title is missing');
  if (!text('description')) errors.push('description is missing');
  if (!validDate(data.updated)) errors.push('updated must be a real date written as YYYY-MM-DD');
  if (!Array.isArray(data.lessons) || !data.lessons.length) errors.push('lessons must list at least one lesson folder');
  for (const lesson of Array.isArray(data.lessons) ? data.lessons : []) {
    if (!context.lessons.has(lesson)) errors.push(`lesson "${lesson}" is not a lesson folder with docs/en.md`);
  }
  if (new Set(data.lessons || []).size !== (data.lessons || []).length) errors.push('lessons lists a lesson twice');
  if (!Array.isArray(data.sources)) errors.push('sources must be a list of URLs or []');
  for (const source of Array.isArray(data.sources) ? data.sources : []) {
    let url = null;
    try { url = new URL(source); } catch (_) {}
    if (!url || url.protocol !== 'https:') errors.push(`source "${source}" must be an https URL`);
  }
  if (!Array.isArray(data.faq) || !data.faq.length) errors.push('faq must hold at least one question');
  for (const [index, item] of (Array.isArray(data.faq) ? data.faq : []).entries()) {
    if (!item || typeof item.q !== 'string' || !item.q.trim() || typeof item.a !== 'string' || !item.a.trim()) errors.push(`faq item ${index + 1} needs a "q" and an "a"`);
  }
  errors.push(...fenceErrors(body));
  const prose = proseLines(body);
  if (prose.some(line => /^#\s/.test(line))) errors.push('the body must not hold an H1; the page H1 comes from title');
  const slots = prose.filter(line => FAQ_MARK.test(line.trim())).length;
  if (slots !== 1) errors.push(`the body must hold one {{faq}} line, found ${slots}`);
  const { lead } = splitLead(body);
  if (!lead || /^(?:#|\||```|~~~|[-*+]\s|\d+[.)]\s|>|\{\{)/.test(lead)) errors.push('the body must open with a plain paragraph');
  if (kind.type === 'comparison' && !prose.some(line => /^\s*\|?\s*:?-{3,}:?\s*\|/.test(line))) errors.push('a comparison needs a Markdown table');
  for (const line of prose) {
    for (const match of line.matchAll(/\]\((\/[^)\s]*)\)/g)) {
      const target = match[1].split(/[?#]/)[0].replace(/(.)\/$/, '$1');
      if (target.startsWith('/learn/')) {
        if (!context.cleanLessons.has(target)) errors.push(`link ${match[1]} does not map to a lesson`);
      } else if (target.startsWith('/phase/')) {
        if (!context.phaseSlugs.has(target.slice('/phase/'.length))) errors.push(`link ${match[1]} does not map to a phase`);
      } else if (!context.routes.has(target) && !context.hrefs.has(target)) {
        errors.push(`link ${match[1]} does not map to a page of this site`);
      }
    }
  }
  return errors;
}

function loadCompare(root = REPO_ROOT) {
  const lessons = lessonIndex(root);
  const entries = [];
  const errors = [];
  for (const kind of Object.values(KINDS)) {
    const dir = path.join(root, kind.source);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter(file => file.endsWith('.md')).sort()) {
      const file = `${kind.source}/${name}`;
      try {
        const { data, body } = parseSource(fs.readFileSync(path.join(dir, name), 'utf8'), file);
        const id = kind.id(String(data.slug || path.basename(name, '.md')));
        entries.push({ file, kind, data, body, id, href: `${kind.base}/${id}` });
      } catch (error) {
        errors.push(error.message);
      }
    }
  }
  const context = {
    lessons,
    cleanLessons: new Map(Array.from(lessons.values(), lesson => [lesson.href, lesson])),
    phaseSlugs: new Set(Array.from(lessons.values(), lesson => lesson.phaseSlug)),
    routes: siteRoutes(root),
    hrefs: new Set(entries.map(entry => entry.href).concat(Object.values(KINDS).map(kind => kind.base))),
  };
  const seen = new Map();
  for (const entry of entries) {
    for (const message of entryErrors(entry, context)) errors.push(`${entry.file}: ${message}`);
    if (seen.has(entry.href)) errors.push(`${entry.file}: ${entry.href} is already used by ${seen.get(entry.href)}`);
    seen.set(entry.href, entry.file);
  }
  return { entries, errors, context };
}

function warnings(entries) {
  const list = [];
  for (const { file, data } of entries) {
    if (String(data.title || '').length > TITLE_LIMIT) list.push(`${file}: title is ${data.title.length} characters, over ${TITLE_LIMIT}`);
    if (String(data.description || '').length > DESCRIPTION_LIMIT) list.push(`${file}: description is ${data.description.length} characters, over ${DESCRIPTION_LIMIT}`);
  }
  return list;
}

function checked(root) {
  const loaded = loadCompare(root);
  if (loaded.errors.length) throw new Error(`Compare sources have errors.\n${loaded.errors.join('\n')}`);
  return loaded;
}

function comparePages({ root = REPO_ROOT } = {}) {
  const { entries } = checked(root);
  const pages = [];
  for (const kind of Object.values(KINDS)) {
    const members = entries.filter(entry => entry.kind === kind);
    if (!members.length) continue;
    pages.push({ href: kind.base, lastmod: members.map(entry => entry.data.updated).sort().pop(), type: `${kind.type}-index` });
    for (const entry of members) pages.push({ href: entry.href, lastmod: entry.data.updated, type: kind.type });
  }
  return pages;
}

function breadcrumbHtml(items) {
  return `<nav class="hub-breadcrumb" aria-label="Breadcrumb"><ol>${items.map((item, index) => (index === items.length - 1
    ? `<li><span aria-current="page">${escapeHtml(item.name)}</span></li>`
    : `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.name)}</a></li>`)).join('')}</ol></nav>`;
}

function footer() {
  const links = FOOTER_LINKS.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join('');
  return `<footer class="site-footer"><div class="container"><div class="footer-inner"><p>${SITE_NAME} · open source · free forever.</p><nav class="footer-links" aria-label="Site">${links}<a href="${REPO}" target="_blank" rel="noopener">GitHub</a></nav></div></div></footer>`;
}

function shell({ title, description, href, ogType, modified, jsonLd, main }, assets) {
  const canonical = ORIGIN + href;
  const article = modified ? `\n<meta property="article:modified_time" content="${modified}">` : '';
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="/">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="author" content="${AUTHOR}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${SITE_NAME}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${SITE_NAME}">${article}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${IMAGE}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONT_LINK}" rel="stylesheet">
${assets.head}
<script>${THEME_SCRIPT}</script>
<script type="application/ld+json">${jsonForHtml({ '@context': 'https://schema.org', '@graph': jsonLd })}</script>
</head>
<body>
<a href="${href}#main" class="skip-link">Skip to content</a>
${SITE_HEADER}
${main}
${footer()}
${assets.body}
<script defer src="https://va.vercel-scripts.com/v1/script.js"></script>
</body>
</html>
`;
}

function faqHtml(faq) {
  return `<section class="hub-section hub-faq" aria-labelledby="faq"><h2 id="faq">Frequently asked questions</h2>${faq.map(item => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`).join('')}</section>`;
}

function learnHtml(lessons) {
  const items = lessons.map(lesson => `<li><div><a href="${lesson.href}">${escapeHtml(lesson.title)}</a><p class="hub-meta">Phase ${String(lesson.phase).padStart(2, '0')} · Lesson ${lesson.number}</p></div></li>`).join('');
  return `<section class="hub-section" aria-labelledby="learn-it-by-building"><h2 id="learn-it-by-building">${LEARN_HEADING}</h2><p>These free lessons teach each step from scratch:</p><ul class="hub-lessons">${items}</ul></section>`;
}

function sourceLabel(source) {
  const url = new URL(source);
  return (url.hostname.replace(/^www\./, '') + url.pathname).replace(/\/$/, '');
}

function sourcesHtml(sources) {
  if (!sources.length) return '';
  return `<section class="hub-section" aria-labelledby="sources"><h2 id="sources">Sources</h2><ul class="hub-sources">${sources.map(source => `<li><a href="${escapeHtml(source)}" target="_blank" rel="noopener">${escapeHtml(sourceLabel(source))}</a></li>`).join('')}</ul></section>`;
}

function realTitles(html, cleanLessons) {
  return html.replace(/<a href="(\/learn\/[a-z0-9-]+\/[a-z0-9-]+)">[\s\S]*?<\/a>/g, (whole, href) => {
    const lesson = cleanLessons.get(href);
    return lesson ? `<a href="${href}">${escapeHtml(lesson.title)}</a>` : whole;
  });
}

function bodyHtml(entry, context) {
  const { rest } = splitLead(entry.body);
  const slotted = outsideFences(rest, line => (FAQ_MARK.test(line.trim()) ? FAQ_SLOT : line));
  const html = renderMarkdown(slotted);
  const slot = `<p>${FAQ_SLOT}</p>`;
  if (html.split(slot).length !== 2) throw new Error(`${entry.file}: the {{faq}} line must stand alone between two blank lines`);
  const learnId = `<h2 id="${markdown.slugify(LEARN_HEADING)}"`;
  let hasLearn = false;
  const section = chunk => {
    if (!chunk.trim()) return '';
    if (!chunk.startsWith(learnId)) return `<section class="hub-section cmp-prose">${chunk}</section>`;
    hasLearn = true;
    return `<section class="hub-section cmp-prose">${realTitles(chunk, context.cleanLessons)}</section>`;
  };
  const parts = html.split(/(?=<h2 )/).map(chunk => {
    if (!chunk.includes(slot)) return section(chunk);
    const [before, after] = chunk.split(slot);
    return section(before) + faqHtml(entry.data.faq) + section(after);
  });
  return { html: parts.join(''), hasLearn };
}

function moreHtml(entry, entries) {
  const { kind } = entry;
  const peers = entries.filter(other => other.kind === kind && other !== entry);
  const others = Object.values(KINDS).filter(other => other !== kind && entries.some(item => item.kind === other));
  const list = peers.length ? `<ul class="hub-columns">${peers.map(peer => `<li><a href="${peer.href}">${escapeHtml(peer.data.title)}</a></li>`).join('')}</ul>` : '';
  const links = [`<a href="${kind.base}">${kind.all}</a>`].concat(others.map(other => `<a href="${other.base}">${other.all}</a>`), ['<a href="/catalog">Course catalog</a>']);
  return `<section class="hub-section" aria-labelledby="more"><h2 id="more">${kind.more}</h2>${list}<p>${links.join(' · ')}</p></section>`;
}

function trail(entry) {
  return [{ name: 'Home', href: '/' }, { name: entry.kind.crumb, href: entry.kind.base }, { name: entry.data.title, href: entry.href }];
}

function pageJsonLd(entry, lessons) {
  const { data } = entry;
  const url = ORIGIN + entry.href;
  return [
    {
      '@type': 'Article',
      '@id': `${url}#article`,
      headline: data.title,
      description: data.description,
      url,
      mainEntityOfPage: url,
      image: IMAGE,
      inLanguage: 'en',
      isAccessibleForFree: true,
      dateModified: data.updated,
      author: { '@type': 'Person', '@id': `${ORIGIN}/#maintainer`, name: AUTHOR },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: `${ORIGIN}/` },
      isPartOf: { '@type': 'Course', name: SITE_NAME, url: `${ORIGIN}/` },
      hasPart: lessons.map(lesson => ({ '@type': 'LearningResource', name: lesson.title, url: ORIGIN + lesson.href })),
      ...(data.sources.length ? { citation: data.sources } : {}),
    },
    {
      '@type': 'FAQPage',
      '@id': `${url}#faq`,
      mainEntity: data.faq.map(item => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
    },
    { '@id': `${url}#breadcrumb`, ...breadcrumbJsonLd(trail(entry)) },
  ];
}

function entryPage(entry, entries, context, assets) {
  const { data, kind } = entry;
  const lessons = data.lessons.map(lesson => context.lessons.get(lesson));
  const { lead } = splitLead(entry.body);
  const body = bodyHtml(entry, context);
  const ledeHtml = renderMarkdown(lead).replace(/^<p>/, '<p class="hub-lede">');
  const main = `<main id="main" class="hub-page cmp-page"><div class="container hub-wrap">${breadcrumbHtml(trail(entry))}`
    + `<article><header class="hub-hero"><p class="hub-kicker">${kind.kicker}</p><h1>${escapeHtml(data.title)}</h1>${ledeHtml}`
    + `<p class="cmp-updated">Last updated <time datetime="${data.updated}">${longDate(data.updated)}</time> · By <a href="/about">${AUTHOR}</a></p></header>`
    + body.html
    + (body.hasLearn ? '' : learnHtml(lessons))
    + sourcesHtml(data.sources)
    + `</article>${moreHtml(entry, entries)}</div></main>`;
  return shell({ title: data.title, description: data.description, href: entry.href, ogType: 'article', modified: data.updated, jsonLd: pageJsonLd(entry, lessons), main }, assets);
}

function indexSections(kind, entries) {
  const members = entries.filter(entry => entry.kind === kind);
  const groups = (kind.groups || [])
    .map(group => ({ ...group, members: members.filter(entry => (entry.data.group || kind.groups[0].id) === group.id) }))
    .filter(group => group.members.length);
  return groups.length > 1 ? groups : [{ id: 'all', heading: kind.all, members }];
}

function indexPicks(kind, entries) {
  const hrefs = new Set(entries.map(entry => entry.href));
  return kind.picks.map(([id, label, example]) => ({ href: `${kind.base}/${id}`, label, example }))
    .filter(pick => hrefs.has(pick.href));
}

function indexPage(kind, entries, assets) {
  const sections = indexSections(kind, entries);
  const members = sections.flatMap(section => section.members);
  const others = Object.values(KINDS).filter(other => other !== kind && entries.some(entry => entry.kind === other));
  const url = ORIGIN + kind.base;
  const crumbs = [{ name: 'Home', href: '/' }, { name: kind.crumb, href: kind.base }];
  const description = kind.indexDescription(members.length);
  const picks = indexPicks(kind, members);
  const examples = picks.map(pick => `<li><a href="${pick.href}">${escapeHtml(pick.label)}</a><p>${escapeHtml(pick.example)}</p></li>`).join('');
  const jumps = sections.map(section => `<a href="${kind.base}#${section.id}">${escapeHtml(section.jump || section.heading)} (${section.members.length})</a>`).join('');
  const item = entry => `<li><div><a href="${entry.href}">${escapeHtml(entry.data.title)}</a><p>${escapeHtml(entry.data.description)}</p>`
    + `<p class="hub-meta">Updated <time datetime="${entry.data.updated}">${longDate(entry.data.updated)}</time></p></div></li>`;
  const lists = sections.map(section => `<section class="hub-section" aria-labelledby="${section.id}"><h2 id="${section.id}">${escapeHtml(section.heading)}</h2><ul class="hub-lessons">${section.members.map(item).join('')}</ul></section>`).join('');
  const links = others.map(other => `<a href="${other.base}">${other.all}</a>`).concat(['<a href="/catalog">Course catalog</a>', '<a href="/glossary">Glossary</a>']);
  const main = `<main id="main" class="hub-page cmp-page"><div class="container hub-wrap">${breadcrumbHtml(crumbs)}`
    + `<header class="hub-hero"><p class="hub-kicker">${members.length} ${members.length === 1 ? 'page' : 'pages'}</p><h1>${escapeHtml(kind.indexHeading)}</h1><p class="hub-lede">${escapeHtml(kind.indexLede)}</p></header>`
    + (sections.length > 1 ? `<nav class="cmp-jumps" aria-label="Jump to section">${jumps}</nav>` : '')
    + (examples ? `<ul class="cmp-picks" aria-label="Worked examples">${examples}</ul>` : '')
    + lists
    + `<section class="hub-section" aria-labelledby="more"><h2 id="more">Keep going</h2><p>${links.join(' · ')}</p></section></div></main>`;
  const jsonLd = [
    {
      '@type': 'CollectionPage',
      '@id': `${url}#page`,
      name: kind.indexTitle,
      description,
      url,
      inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${ORIGIN}/` },
      mainEntity: { '@type': 'ItemList', itemListElement: members.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, url: ORIGIN + entry.href, name: entry.data.title })) },
    },
    { '@id': `${url}#breadcrumb`, ...breadcrumbJsonLd(crumbs) },
  ];
  return shell({ title: kind.indexTitle, description, href: kind.base, ogType: 'website', jsonLd, main }, assets);
}

function comparisonSides(title) {
  const head = String(title).split(':')[0];
  if (!/\svs\.?\s/i.test(head)) return [];
  const sides = head.split(/\s+vs\.?\s+/i).map(side => side.trim()).filter(Boolean);
  const last = sides[sides.length - 1].split(/\s+/);
  const names = new Set(sides);
  for (const side of sides.slice(0, -1)) {
    for (let cut = 1; cut < last.length; cut++) names.add(`${side} ${last.slice(cut).join(' ')}`);
  }
  return Array.from(names);
}

function termNames(term) {
  const names = [term.term].concat(term.aliases || []);
  const short = /^(.+?)\s*\(([^)]+)\)\s*$/.exec(term.term);
  if (short) names.push(short[1], short[2]);
  return names;
}

function termKey(name) {
  return glossaryLookupKey(String(name).replace(/[-\u2010-\u2015]/g, ' '));
}

function glossaryTerms(root) {
  const file = path.join(root, 'glossary', 'terms.md');
  if (!fs.existsSync(file)) return [];
  return require('./build.js').parseGlossary(fs.readFileSync(file, 'utf8'));
}

function compareMap(entries, terms = []) {
  const byName = new Map();
  for (const term of terms) for (const name of termNames(term)) if (!byName.has(termKey(name))) byName.set(termKey(name), term);
  const lessons = {};
  const termLinks = {};
  const pages = [];
  const link = entry => ({ href: entry.href, title: entry.data.title, type: entry.kind.type });
  for (const entry of entries) {
    const matched = [];
    for (const side of entry.kind.type === 'comparison' ? comparisonSides(entry.data.title) : []) {
      const term = byName.get(termKey(side));
      if (term && !matched.includes(term.slug)) matched.push(term.slug);
    }
    for (const slug of matched) (termLinks[slug] = termLinks[slug] || []).push(link(entry));
    for (const lesson of entry.data.lessons) (lessons[lesson] = lessons[lesson] || []).push(link(entry));
    pages.push({ ...link(entry), description: entry.data.description, updated: entry.data.updated, lessons: entry.data.lessons, terms: matched.map(slug => ({ slug, href: termPath(slug) })) });
  }
  const sorted = object => Object.fromEntries(Object.keys(object).sort().map(key => [key, object[key]]));
  return { pages, lessons: sorted(lessons), terms: sorted(termLinks) };
}

function entryMarkdown(entry, context) {
  const { data, kind } = entry;
  const faq = ['## Frequently asked questions'].concat(data.faq.flatMap(item => ['', `### ${item.q}`, '', item.a])).join('\n');
  let learning = false;
  const body = absoluteLinks(outsideFences(entry.body.trim(), line => {
    if (FAQ_MARK.test(line.trim())) return faq;
    if (line.startsWith('## ')) learning = line.trim() === `## ${LEARN_HEADING}`;
    if (!learning) return line;
    return line.replace(/\[[^\]]*\]\((\/learn\/[a-z0-9-]+\/[a-z0-9-]+)\)/g, (whole, href) => (context.cleanLessons.has(href) ? `[${context.cleanLessons.get(href).title}](${href})` : whole));
  }));
  const lines = [`# ${data.title}`, '', `Canonical page: ${ORIGIN}${entry.href}`, `Last updated: ${data.updated}`, '', body];
  if (!proseLines(entry.body).some(line => line.trim() === `## ${LEARN_HEADING}`)) {
    lines.push('', `## ${LEARN_HEADING}`, '', 'These free lessons teach each step from scratch:', '');
    for (const lesson of data.lessons.map(item => context.lessons.get(item))) lines.push(`- [${lesson.title}](${ORIGIN}${lesson.href})\n  Phase ${String(lesson.phase).padStart(2, '0')} · Lesson ${lesson.number}`);
  }
  if (data.sources.length) {
    lines.push('', '## Sources', '');
    for (const source of data.sources) lines.push(`- [${sourceLabel(source)}](${source})`);
  }
  lines.push('', `[${kind.all}](${ORIGIN}${kind.base}) | [Course catalog](${ORIGIN}/catalog) | [Curriculum index](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function indexMarkdown(kind, entries) {
  const sections = indexSections(kind, entries);
  const lines = [`# ${kind.indexHeading.charAt(0).toUpperCase()}${kind.indexHeading.slice(1)}`, '', `Canonical page: ${ORIGIN}${kind.base}`, '', kind.indexLede, ''];
  const picks = indexPicks(kind, entries);
  if (picks.length) lines.push(...picks.map(pick => `- [${pick.label}](${ORIGIN}${pick.href}) · ${pick.example}`), '');
  sections.forEach((section, index) => {
    if (sections.length > 1) lines.push(...(index ? [''] : []), `## ${section.heading}`, '');
    for (const entry of section.members) lines.push(`- [${entry.data.title}](${ORIGIN}${entry.href}): ${entry.data.description} Updated ${longDate(entry.data.updated)}.`);
  });
  const others = Object.values(KINDS).filter(other => other !== kind && entries.some(entry => entry.kind === other));
  lines.push('', '## Keep going', '', others.map(other => `[${other.all}](${ORIGIN}${other.base})`).concat([`[Course catalog](${ORIGIN}/catalog)`, `[Glossary](${ORIGIN}/glossary)`]).join(' · '));
  lines.push('', `[Course catalog](${ORIGIN}/catalog) | [Curriculum index](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function buildCompare({ root = REPO_ROOT, siteDir = __dirname, version = true, terms } = {}) {
  const { entries, context } = checked(root);
  const assets = version ? { head: versionHtml(HEAD_ASSETS, siteDir), body: versionHtml(BODY_ASSETS, siteDir) } : { head: HEAD_ASSETS, body: BODY_ASSETS };
  const files = new Map();
  const pages = [];
  for (const kind of Object.values(KINDS)) {
    const members = entries.filter(entry => entry.kind === kind);
    if (!members.length) continue;
    const pagesDir = `agent-pages${kind.base}`;
    files.set(`${pagesDir}/index.md`, indexMarkdown(kind, entries));
    for (const entry of members) files.set(`${pagesDir}/${entry.id}.md`, entryMarkdown(entry, context));
    const index = { file: `${INDEX_DIR}/${kind.base.slice(1)}.html`, href: kind.base, type: `${kind.type}-index`, lastmod: members.map(entry => entry.data.updated).sort().pop(), html: indexPage(kind, entries, assets) };
    pages.push(index);
    for (const entry of members) pages.push({ file: `${kind.dir}/${entry.id}.html`, href: entry.href, type: kind.type, lastmod: entry.data.updated, entry, html: entryPage(entry, entries, context, assets) });
  }
  for (const page of pages) files.set(page.file, page.html);
  const map = compareMap(entries, terms || glossaryTerms(root));
  return { entries, pages, files, map, warnings: warnings(entries) };
}

function writeCompare({ root = REPO_ROOT, siteDir = __dirname, version = true, terms } = {}) {
  const built = buildCompare({ root, siteDir, version, terms });
  const owned = Object.values(KINDS).flatMap(kind => [kind.dir, `agent-pages${kind.base}`]);
  const indexes = new Set(Object.values(KINDS).map(kind => `${INDEX_DIR}/${kind.base.slice(1)}.html`));
  for (const dir of owned.concat(INDEX_DIR)) {
    const full = path.join(siteDir, dir);
    if (!fs.existsSync(full)) continue;
    for (const name of fs.readdirSync(full).filter(file => /\.(?:html|md)$/.test(file))) {
      const file = `${dir}/${name}`;
      if (built.files.has(file) || (dir === INDEX_DIR && !indexes.has(file))) continue;
      fs.unlinkSync(path.join(full, name));
    }
  }
  for (const [file, body] of built.files) {
    fs.mkdirSync(path.dirname(path.join(siteDir, file)), { recursive: true });
    fs.writeFileSync(path.join(siteDir, file), body, 'utf8');
  }
  fs.writeFileSync(path.join(siteDir, MAP_FILE), `${JSON.stringify(built.map)}\n`, 'utf8');
  return built;
}

function visibleText(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function checkCompare(built) {
  const problems = built.warnings.slice();
  for (const page of built.pages) {
    const { html, href } = page;
    const count = pattern => (html.match(pattern) || []).length;
    if (count(/<h1[\s>]/g) !== 1) problems.push(`${href}: expected one H1`);
    if (count(/<link rel="canonical"/g) !== 1 || !html.includes(`<link rel="canonical" href="${ORIGIN}${href}">`)) problems.push(`${href}: expected one canonical that points at the page`);
    const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), match => match[1]);
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
    if (repeated.length) problems.push(`${href}: repeated ids ${Array.from(new Set(repeated)).join(', ')}`);
    if (!page.entry) continue;
    const text = visibleText(/<main[\s\S]*<\/main>/.exec(html)[0]);
    const source = page.entry.data.searches_source;
    if (typeof source === 'string' && source && text.includes(source)) problems.push(`${href}: the page shows searches_source`);
    for (const key of HIDDEN_KEYS) if (new RegExp(`\\b${key}:`).test(text)) problems.push(`${href}: the page shows the front matter key ${key}`);
    for (const item of page.entry.data.faq) if (!text.includes(item.q) || !text.includes(item.a)) problems.push(`${href}: FAQ "${item.q}" is not visible`);
    if (html.includes(FAQ_SLOT)) problems.push(`${href}: the FAQ marker is still in the page`);
    if (page.entry.kind.type === 'comparison' && !/<div class="table-wrap[^"]*"><table>/.test(html)) problems.push(`${href}: the table is not inside a scrolling wrapper`);
  }
  return problems;
}

async function main(argv) {
  await code.init();
  if (argv.includes('--check')) {
    const built = buildCompare({ version: false });
    const second = buildCompare({ version: false });
    const problems = checkCompare(built);
    if (JSON.stringify(Array.from(built.files)) !== JSON.stringify(Array.from(second.files))) problems.push('two builds of the same input gave different bytes');
    console.log(`Checked ${built.pages.length} compare and how-to pages.`);
    for (const problem of problems) console.error(`  ${problem}`);
    return problems.length ? 1 : 0;
  }
  const built = writeCompare();
  for (const warning of built.warnings) console.warn(`compare: ${warning}`);
  const total = type => built.pages.filter(page => page.type === type).length;
  console.log(`Wrote ${total('comparison')} comparisons to site/${KINDS.comparison.dir}/, ${total('guide')} how-to guides to site/${KINDS.guide.dir}/, their index pages and site/${MAP_FILE}`);
  return 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then(status => { process.exitCode = status; }, error => {
    console.error(`compare build: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { parseSource, comparePages, buildCompare, writeCompare, checkCompare, comparisonSides, visibleText, KINDS, MAP_FILE };
