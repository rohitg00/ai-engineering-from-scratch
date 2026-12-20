const fs = require('node:fs');
const path = require('node:path');
const { ORIGIN, SEARCH_PATH, agentMeta, withAgentDirective, withMarkdownDirective } = require('../lib/agent-search');
const { ARD_LINK, ardManifest } = require('../lib/agent-ard');

const SITE = __dirname;
const ROOT = path.join(SITE, '..');
const CHUNK = 1400;
const MIN_CHUNK = 40;
const LIST_LIMIT = 30;
const SEARCH_HEADING = '## Search and full index';
const HTML_ONLY = new Set(['404.html', 'assessment.html', 'highlights.html', 'playground.html', 'project.html']);
const SKIPPED_SECTIONS = /^(?:exercises?|further reading|references)$/i;
const KINDS = { Practice: 'practice', 'Cheat sheet': 'cheatsheet', Phase: 'phase', Glossary: 'glossary', Manual: 'manual' };
const WEBMCP_SCRIPT = '<script src="/webmcp.js" defer></script>';
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&nbsp;': ' ' };

function chunks(text, size = CHUNK) {
  const out = [];
  let current = '';
  for (const line of String(text || '').split('\n')) {
    for (let at = 0; at < line.length || at === 0; at += size) {
      const piece = line.slice(at, at + size);
      if (current && current.length + piece.length + 1 > size) { out.push(current); current = ''; }
      current = current ? `${current}\n${piece}` : piece;
      if (!line.length) break;
    }
  }
  if (current) out.push(current);
  return out.map(value => value.trim()).filter(value => value.length >= MIN_CHUNK);
}

function markdownSections(markdown) {
  const sections = [{ section: '', lines: [] }];
  let fence = null;
  for (const line of String(markdown || '').split(/\r?\n/)) {
    const open = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (open && !fence) fence = open[1];
    else if (open && fence && open[1][0] === fence[0] && open[1].length >= fence.length && !open[2].trim()) fence = null;
    const heading = !fence && !open ? /^##\s+(.+?)\s*#*\s*$/.exec(line) : null;
    if (heading) sections.push({ section: heading[1], lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  return sections.map(({ section, lines }) => ({ section, markdown: lines.join('\n') }));
}

function htmlText(html) {
  return String(html || '')
    .replace(/<(script|style|svg|template|noscript|pre)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(?:p|div|section|li|ul|ol|pre|tr|table|h[1-6]|header|dd|dt|blockquote)>|<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/g, entity => ENTITIES[entity])
    .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
}

function htmlSections(html) {
  const main = /<main\b[^>]*>([\s\S]*)<\/main>/i.exec(html);
  const body = main ? main[1] : html;
  const title = htmlText((/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(body) || [])[1] || '');
  const parts = body.split(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  const sections = [{ section: '', text: htmlText(parts[0]) }];
  for (let at = 1; at < parts.length; at += 2) sections.push({ section: htmlText(parts[at]), text: htmlText(parts[at + 1]) });
  return { title, sections };
}

function sitePath(url) {
  return url.startsWith(ORIGIN) ? url.slice(ORIGIN.length) || '/' : url;
}

function collectPassages({ resources, pages = [], interviews = [], markdownText }) {
  const passages = [];
  const add = (url, title, section, kind, text) => {
    for (const piece of chunks(text)) passages.push({ url: sitePath(url), title, section, kind, text: piece });
  };
  for (const entry of resources) {
    for (const { section, markdown } of markdownSections(entry.markdown)) if (!SKIPPED_SECTIONS.test(section)) add(entry.url, entry.title, section, entry.kind, markdownText(markdown));
  }
  for (const page of pages) {
    const { title, sections } = htmlSections(page.content);
    for (const { section, text } of sections) add(page.url, title || page.url, section, KINDS[page.type] || 'page', text);
  }
  for (const record of interviews) add(record.url, record.meta.title, '', 'interview', record.content);
  return passages;
}

function writeSearchIndex({ root = ROOT, siteDir = SITE } = {}) {
  const { collectPages, markdownText } = require('./build-search');
  const resources = JSON.parse(fs.readFileSync(path.join(root, 'generated/agent-content.json'), 'utf8'));
  const interviews = require('./build-interviews').interviewSearchRecords();
  const passages = collectPassages({ resources, pages: collectPages(siteDir), interviews, markdownText });
  fs.writeFileSync(path.join(root, 'generated/agent-search.json'), JSON.stringify(passages));
  return passages.length;
}

function searchSection() {
  return `${SEARCH_HEADING}\n\n` +
    `- Search: \`GET ${ORIGIN}${SEARCH_PATH}?q=<keywords or a question>\` returns ranked Markdown passages from lessons, glossary terms, manuals, practice tasks, and interview questions, each with its source URL. No key.\n` +
    `- [Full index](${ORIGIN}/llms-full.txt): every lesson, glossary term, cheat sheet, project, practice task, interview question, and manual section, with links.\n\n`;
}

function hasSearch(llms) {
  return llms.split('\n').includes(SEARCH_HEADING);
}

function withSearch(llms) {
  if (hasSearch(llms)) return llms;
  const at = llms.search(/^## /m);
  return at < 0 ? llms.trimEnd() + '\n\n' + searchSection() : llms.slice(0, at) + searchSection() + llms.slice(at);
}

function compactSection(block) {
  const isBullet = line => /^\s*- /.test(line);
  let lines = block.split('\n');
  const before = lines.filter(isBullet).length;
  lines = lines.filter(line => !(isBullet(line) && line.includes(' · [raw](')));
  if (lines.filter(isBullet).length > LIST_LIMIT) lines = lines.filter(line => !isBullet(line));
  const removed = before - lines.filter(isBullet).length;
  if (!removed) return block;
  const kept = lines.filter((line, at) => {
    if (!line.startsWith('### ')) return true;
    const next = lines.slice(at + 1).find(value => value.trim());
    return Boolean(next) && !next.startsWith('#');
  });
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + `\n\n${removed} links are in the [full index](${ORIGIN}/llms-full.txt).\n\n`;
}

function compactLlms(full) {
  const blocks = full.split(/^(?=## )/m);
  return blocks.map((block, at) => (at === 0 || block.startsWith(SEARCH_HEADING) ? block : compactSection(block))).join('');
}

function splitLlms(siteDir = SITE) {
  const file = path.join(siteDir, 'llms.txt');
  const source = fs.readFileSync(file, 'utf8');
  if (hasSearch(source)) return false;
  const full = withSearch(source);
  fs.writeFileSync(path.join(siteDir, 'llms-full.txt'), full);
  fs.writeFileSync(file, compactLlms(full));
  return true;
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return ['pagefind', 'node_modules', 'agent-pages'].includes(entry.name) ? [] : htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

function withAgentMeta(html) {
  if (html.includes('name="agent:endpoint"')) return html;
  const at = html.search(/<\/head>/i);
  return at < 0 ? html : html.slice(0, at) + agentMeta() + html.slice(at);
}

function injectAgentMeta(siteDir = SITE) {
  let changed = 0;
  for (const file of htmlFiles(siteDir)) {
    const source = fs.readFileSync(file, 'utf8');
    const output = withAgentMeta(source);
    if (output !== source) { fs.writeFileSync(file, output); changed += 1; }
  }
  return changed;
}

function withAgentHead(html) {
  const at = html.search(/<\/head>/i);
  if (at < 0) return html;
  const tags = [];
  if (!/<link\b[^>]*\brel="ard"/i.test(html)) tags.push(ARD_LINK);
  if (!/<script\b[^>]*\bsrc="\/webmcp\.js(?:\?[^"]*)?"/i.test(html)) tags.push(WEBMCP_SCRIPT);
  return tags.length ? html.slice(0, at) + tags.map(tag => `  ${tag}\n`).join('') + html.slice(at) : html;
}

function injectAgentHead(siteDir = SITE) {
  let changed = 0;
  for (const file of htmlFiles(siteDir)) {
    const source = fs.readFileSync(file, 'utf8');
    const output = withAgentHead(source);
    if (output !== source) { fs.writeFileSync(file, output); changed += 1; }
  }
  return changed;
}

function writeArdManifest({ root = ROOT, siteDir = SITE } = {}) {
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const manifest = ardManifest({
    server: read(path.join(siteDir, 'server.json')),
    tools: require(path.join(root, 'api/mcp')).TOOLS,
    openapi: read(path.join(siteDir, 'openapi.json')),
    skills: read(path.join(siteDir, 'agent-skills/index.json')),
  });
  fs.writeFileSync(path.join(siteDir, 'ard.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest.entries.length;
}

function injectAgentDirective(siteDir = SITE) {
  let changed = 0;
  for (const file of htmlFiles(siteDir)) {
    const source = fs.readFileSync(file, 'utf8');
    const output = withAgentDirective(source, { markdown: !HTML_ONLY.has(path.relative(siteDir, file)) });
    if (output !== source) { fs.writeFileSync(file, output); changed += 1; }
  }
  return changed;
}

function markdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(full);
    return entry.name.endsWith('.md') ? [full] : [];
  });
}

function injectMarkdownDirective(siteDir = SITE) {
  let changed = 0;
  for (const file of markdownFiles(path.join(siteDir, 'agent-pages'))) {
    const source = fs.readFileSync(file, 'utf8');
    const output = withMarkdownDirective(source);
    if (output !== source) { fs.writeFileSync(file, output); changed += 1; }
  }
  return changed;
}

function build() {
  if (!fs.existsSync(path.join(ROOT, 'generated/agent-content.json'))) {
    console.log('generated/agent-content.json is missing; skipped agent search. Run node site/build-agents.js first to build it.');
    return;
  }
  const passages = writeSearchIndex();
  const split = splitLlms();
  const pages = injectAgentMeta();
  const heads = injectAgentHead();
  const ard = writeArdManifest();
  const directives = injectAgentDirective();
  const markdown = injectMarkdownDirective();
  console.log(`Wrote ${passages} search passages to generated/agent-search.json, ${split ? 'split llms.txt into a short index and llms-full.txt' : 'kept the split llms.txt'}, and added agent search metadata to ${pages} pages.`);
  console.log(`Added the agent directive to ${directives} HTML pages and ${markdown} Markdown pages.`);
  console.log(`Wrote ${ard} ARD entries to ard.json and linked it with the WebMCP script from ${heads} pages.`);
}

module.exports = { chunks, markdownSections, htmlText, htmlSections, collectPassages, writeSearchIndex, withSearch, compactLlms, splitLlms, withAgentMeta, injectAgentMeta, withAgentHead, injectAgentHead, writeArdManifest, injectAgentDirective, injectMarkdownDirective, build, SEARCH_HEADING };

if (require.main === module) build();
