const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { once } = require('node:events');
const { spawnSync } = require('node:child_process');
const compare = require('./build-compare');
const code = require('./lib/code');
const config = require('../vercel.json');
const { lessonCleanPath } = require('../lib/hub-routes');
const { collectPages, SOURCES } = require('./build-search');
const { writeHubSitemaps } = require('./build.js');
const { stampCards } = require('../lib/og-cards');

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://aiengineeringfromscratch.com';

function realLessons() {
  const lessons = new Map();
  for (const phase of fs.readdirSync(path.join(ROOT, 'phases'))) {
    const dir = path.join(ROOT, 'phases', phase);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const lesson of fs.readdirSync(dir)) {
      const doc = path.join(dir, lesson, 'docs', 'en.md');
      if (!fs.existsSync(doc)) continue;
      const heading = /^#\s+(.+?)\s*$/m.exec(fs.readFileSync(doc, 'utf8'));
      lessons.set(lessonCleanPath(`phases/${phase}/${lesson}`), heading ? heading[1].trim() : '');
    }
  }
  return lessons;
}

function jsonLd(html) {
  const blocks = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), match => JSON.parse(match[1]));
  assert.equal(blocks.length, 1);
  return blocks[0]['@graph'];
}

function meta(html, name) {
  const match = new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)">`).exec(html);
  return match ? compare.visibleText(match[1]) : null;
}

function mainOf(html) {
  return /<main[\s\S]*<\/main>/.exec(html)[0];
}

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-compare-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const all = {
    'phases/01-alpha/01-first-thing/docs/en.md': '# First Thing — Built by Hand\n\nBody.\n',
    'phases/01-alpha/02-second-thing/docs/en.md': '# Second Thing & More\n\nBody.\n',
    'vercel.json': JSON.stringify({ rewrites: [{ source: '/roadmap', destination: '/roadmap.html' }] }),
    ...files,
  };
  for (const [name, body] of Object.entries(all)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), body);
  }
  return root;
}

function source({ slug = 'first-vs-second', type = 'comparison', extra = '', body } = {}) {
  return `---
slug: ${slug}
type: ${type}
title: "First vs Second: Which to Use"
description: "First does one job and Second does another. A table, code and lessons."
phrase: "first vs second"
searches: 4321
difficulty: 7
searches_date: 2026-12-04
searches_source: "A keyword tool export, pulled 2026-12-04"
updated: 2026-11-30
lessons:
  - phases/01-alpha/01-first-thing
  - phases/01-alpha/02-second-thing
sources:
  - https://example.com/spec/first
faq:
  - q: "Is First \\"better\\" than Second?"
    a: "Neither. Use First for <small> jobs & Second for large ones."
  - q: "Can I use both?"
    a: "Yes."
${extra}---

${body || `First is small and **fast**. Second is large. See the [roadmap](/roadmap).

## First vs Second at a glance

| | First | Second |
|---|---|---|
| Size | Small | Large |

## Code: one example per side

\`\`\`python
print("{{faq}}")
\`\`\`

\`\`\`text
{{faq}}
\`\`\`

{{faq}}

## Learn it by building

1. [First Thing](/learn/alpha/first-thing): the small one.
2. [The second](/learn/alpha/second-thing): the large one.
`}`;
}

test.before(() => code.init());

test('front matter parses scalars, lists, quoted strings and question pairs, and names the bad line', () => {
  const { data, body } = compare.parseSource(source(), 'compare/first-vs-second.md');
  assert.equal(data.slug, 'first-vs-second');
  assert.equal(data.searches, 4321);
  assert.equal(data.updated, '2026-11-30');
  assert.deepEqual(data.lessons, ['phases/01-alpha/01-first-thing', 'phases/01-alpha/02-second-thing']);
  assert.deepEqual(data.sources, ['https://example.com/spec/first']);
  assert.deepEqual(data.faq[0], { q: 'Is First "better" than Second?', a: 'Neither. Use First for <small> jobs & Second for large ones.' });
  assert.match(body, /^\s*First is small/);
  assert.deepEqual(compare.parseSource('---\nslug: a\nsources: []\n---\nText\n', 'x.md').data.sources, []);
  assert.throws(() => compare.parseSource('No front matter', 'x.md'), /x\.md: the file must start with front matter/);
  assert.throws(() => compare.parseSource('---\nslug: a\n   odd\n---\n', 'x.md'), /x\.md:3: this front matter line/);
  assert.throws(() => compare.parseSource('---\ntitle: "open\n---\n', 'x.md'), /x\.md:2: a double-quoted value/);
  assert.throws(() => compare.parseSource('---\nslug: a\nslug: b\n---\n', 'x.md'), /"slug" is set twice/);
});

test('a comparison page carries every required part and hides the research fields', t => {
  const root = fixture(t, { 'compare/first-vs-second.md': source(), 'compare/guides/how-to-do-it.md': source({ slug: 'how-to-do-it', type: 'guide', body: 'Do it in two steps.\n\nSecond paragraph.\n\n## The steps\n\n1. [One](/learn/alpha/first-thing)\n\n{{faq}}\n\n## Start here\n\nGo to [the comparison](/compare/first-vs-second).\n' }) });
  const built = compare.buildCompare({ root, siteDir: __dirname, version: false, terms: [] });
  assert.deepEqual(built.pages.map(page => [page.file, page.href]), [
    ['hubs/index/compare.html', '/compare'],
    ['hubs/compare/first-vs-second.html', '/compare/first-vs-second'],
    ['hubs/index/how-to.html', '/how-to'],
    ['hubs/how-to/do-it.html', '/how-to/do-it'],
  ]);
  assert.deepEqual(compare.checkCompare(built), []);
  const page = built.pages[1];
  const html = page.html;
  assert.equal(page.lastmod, '2026-11-30');
  assert.match(html, /<title>First vs Second: Which to Use<\/title>/);
  assert.equal(meta(html, 'description'), 'First does one job and Second does another. A table, code and lessons.');
  assert.equal(meta(html, 'og:url'), `${ORIGIN}/compare/first-vs-second`);
  assert.equal(meta(html, 'og:type'), 'article');
  assert.equal(meta(html, 'og:title'), 'First vs Second: Which to Use');
  assert.equal(meta(html, 'article:modified_time'), '2026-11-30');
  assert.equal(meta(html, 'og:image'), meta(html, 'twitter:image'));
  assert.equal((html.match(/<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/compare\/first-vs-second">/g) || []).length, 1);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  const cards = { 'page/home': { kind: 'home', title: 'AI Engineering from Scratch' } };
  const stamped = stampCards(html, cards);
  assert.match(meta(stamped, 'og:image'), /^https:\/\/aiengineeringfromscratch\.com\/og\/page\/home\.png\?v=[0-9a-f]{12}$/);
  assert.equal(meta(stamped, 'og:image'), meta(stamped, 'twitter:image'));
  for (const name of ['og:image', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card', 'twitter:image']) {
    assert.equal((stamped.match(new RegExp(`<meta (?:name|property)="${name}" content=`, 'g')) || []).length, 1, name);
  }
  assert.equal(stampCards(stamped, cards), stamped);
  const main = mainOf(html);
  assert.match(main, /<h1>First vs Second: Which to Use<\/h1><p class="hub-lede">First is small and <strong>fast<\/strong>\. Second is large\. See the <a href="\/roadmap">roadmap<\/a>\.<\/p>/);
  assert.match(main, /Last updated <time datetime="2026-11-30">30 November 2026<\/time>/);
  assert.match(main, /<nav class="hub-breadcrumb" aria-label="Breadcrumb"><ol><li><a href="\/">Home<\/a><\/li><li><a href="\/compare">Compare<\/a><\/li><li><span aria-current="page">First vs Second: Which to Use<\/span><\/li><\/ol><\/nav>/);
  assert.match(main, /<div class="table-wrap"><table><thead><tr><th><\/th><th>First<\/th><th>Second<\/th><\/tr><\/thead>/);
  assert.match(main, /<div class="cb" data-kind="code" data-lang="python">/);
  assert.equal((compare.visibleText(main).match(/\{\{faq\}\}/g) || []).length, 2, 'the marker inside code blocks stays as code');
  assert.match(main, /<section class="hub-section hub-faq" aria-labelledby="faq"><h2 id="faq">Frequently asked questions<\/h2><h3>Is First &quot;better&quot; than Second\?<\/h3><p>Neither\. Use First for &lt;small&gt; jobs &amp; Second for large ones\.<\/p><h3>Can I use both\?<\/h3><p>Yes\.<\/p><\/section>/);
  assert.ok(main.indexOf('id="faq"') > main.indexOf('id="code-one-example-per-side"') && main.indexOf('id="faq"') < main.indexOf('id="learn-it-by-building"'));
  assert.match(main, /<a href="\/learn\/alpha\/first-thing">First Thing — Built by Hand<\/a>: the small one\./);
  assert.match(main, /<a href="\/learn\/alpha\/second-thing">Second Thing &amp; More<\/a>: the large one\./);
  assert.equal((main.match(/id="learn-it-by-building"/g) || []).length, 1);
  assert.match(main, /<h2 id="sources">Sources<\/h2><ul class="hub-sources"><li><a href="https:\/\/example\.com\/spec\/first" target="_blank" rel="noopener">example\.com\/spec\/first<\/a><\/li><\/ul>/);
  const text = compare.visibleText(main);
  for (const hidden of ['4321', 'A keyword tool export', 'first vs second', 'searches', 'difficulty', 'phrase']) assert.ok(!text.includes(hidden), hidden);

  const [article, faq, crumbs] = jsonLd(html);
  assert.equal(article['@type'], 'Article');
  assert.equal(article.headline, 'First vs Second: Which to Use');
  assert.equal(article.dateModified, '2026-11-30');
  assert.deepEqual(article.author, { '@type': 'Person', '@id': `${ORIGIN}/#maintainer`, name: 'Rohit Ghumare' });
  assert.equal(article.mainEntityOfPage, `${ORIGIN}/compare/first-vs-second`);
  assert.deepEqual(article.citation, ['https://example.com/spec/first']);
  assert.equal(faq['@type'], 'FAQPage');
  assert.deepEqual(faq.mainEntity.map(item => [item.name, item.acceptedAnswer.text]), [['Is First "better" than Second?', 'Neither. Use First for <small> jobs & Second for large ones.'], ['Can I use both?', 'Yes.']]);
  assert.equal(crumbs['@type'], 'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement.map(item => [item.position, item.name, item.item]), [[1, 'Home', `${ORIGIN}/`], [2, 'Compare', `${ORIGIN}/compare`], [3, 'First vs Second: Which to Use', `${ORIGIN}/compare/first-vs-second`]]);

  const guide = mainOf(built.pages[3].html);
  assert.match(guide, /<li><a href="\/how-to">How-to guides<\/a><\/li>/);
  assert.match(guide, /<h2 id="learn-it-by-building">Learn it by building<\/h2>[\s\S]*<a href="\/learn\/alpha\/first-thing">First Thing — Built by Hand<\/a><p class="hub-meta">Phase 01 · Lesson 01<\/p>[\s\S]*<a href="\/learn\/alpha\/second-thing">Second Thing &amp; More<\/a>/);
  assert.ok(guide.indexOf('id="faq"') < guide.indexOf('id="start-here"') && guide.indexOf('id="start-here"') < guide.indexOf('id="learn-it-by-building"'));
  assert.match(guide, /<a href="\/compare\/first-vs-second">the comparison<\/a>/);

  const index = built.pages[0].html;
  assert.equal((index.match(/<h1[\s>]/g) || []).length, 1);
  assert.match(index, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/compare">/);
  assert.match(mainOf(index), /<a href="\/compare\/first-vs-second">First vs Second: Which to Use<\/a><p>First does one job and Second does another\. A table, code and lessons\.<\/p>/);
  assert.match(mainOf(index), /<a href="\/how-to">All how-to guides<\/a>/);
  assert.equal(jsonLd(index)[0].mainEntity.itemListElement[0].url, `${ORIGIN}/compare/first-vs-second`);

  const markdownPage = built.files.get('agent-pages/compare/first-vs-second.md');
  assert.match(markdownPage, /^# First vs Second: Which to Use\n\nCanonical page: https:\/\/aiengineeringfromscratch\.com\/compare\/first-vs-second\nLast updated: 2026-11-30\n/);
  assert.match(markdownPage, /\n## Frequently asked questions\n\n### Is First "better" than Second\?\n\nNeither\./);
  assert.match(markdownPage, /\]\(https:\/\/aiengineeringfromscratch\.com\/learn\/alpha\/first-thing\)/);
  assert.match(markdownPage, /print\("\{\{faq\}\}"\)/);
  assert.ok(!/searches|difficulty|phrase/.test(markdownPage));
  assert.match(built.files.get('agent-pages/how-to/index.md'), /^# AI engineering how-to guides\n\nCanonical page: https:\/\/aiengineeringfromscratch\.com\/how-to\n/);
});

test('bad sources stop the build and each problem names its file', t => {
  const cases = [
    [source().replace('phases/01-alpha/02-second-thing', 'phases/01-alpha/09-missing'), /first-vs-second\.md: lesson "phases\/01-alpha\/09-missing" is not a lesson folder/],
    [source().replace('/learn/alpha/second-thing', '/learn/alpha/no-such-lesson'), /link \/learn\/alpha\/no-such-lesson does not map to a lesson/],
    [source().replace('(/roadmap)', '(/no-such-page)'), /link \/no-such-page does not map to a page of this site/],
    [source().replace('\n{{faq}}\n\n## Learn', '\n## Learn'), /must hold one \{\{faq\}\} line, found 0/],
    [source().replace('## First vs Second at a glance', '# First vs Second'), /must not hold an H1/],
    [source().replace('```python', '```'), /a fenced code block needs a language tag/],
    [source().replace('slug: first-vs-second', 'slug: other-name'), /slug "other-name" must match the file name/],
    [source().replace('type: comparison', 'type: guide'), /type must be "comparison"/],
    [source().replace('updated: 2026-11-30', 'updated: 2026-02-31'), /updated must be a real date/],
    [source().replace('https://example.com/spec/first', 'http://example.com/spec'), /must be an https URL/],
    [source({ extra: 'rank: 3\n' }), /unknown front matter key "rank"/],
    [source({ extra: 'group: tools\n' }), /group must be one of: concepts, courses/],
    [source().replace(/\| \| First[\s\S]*?Large \|\n/, 'No table here.\n'), /a comparison needs a Markdown table/],
  ];
  for (const [text, pattern] of cases) {
    const root = fixture(t, { 'compare/first-vs-second.md': text });
    assert.throws(() => compare.buildCompare({ root, siteDir: __dirname, version: false, terms: [] }), pattern);
    assert.throws(() => compare.comparePages({ root }), pattern);
  }
  const twice = fixture(t, { 'compare/guides/how-to-do-it.md': source({ slug: 'how-to-do-it', type: 'guide' }), 'compare/guides/do-it.md': source({ slug: 'do-it', type: 'guide' }) });
  assert.throws(() => compare.comparePages({ root: twice }), /\/how-to\/do-it is already used by compare\/guides\/do-it\.md/);
});

test('every real comparison and guide builds into a complete page', () => {
  const lessons = realLessons();
  const built = compare.buildCompare({ version: false });
  const again = compare.buildCompare({ version: false });
  assert.deepEqual(Array.from(again.files), Array.from(built.files), 'two builds give the same bytes');
  assert.deepEqual(compare.checkCompare(built), []);
  const entries = built.pages.filter(page => page.entry);
  assert.ok(entries.some(page => page.type === 'comparison'), 'compare/ holds at least one comparison');
  assert.equal(new Set(built.pages.map(page => page.href)).size, built.pages.length);
  for (const page of entries) {
    const { html, href, entry } = page;
    const { data } = entry;
    assert.match(href, entry.kind.type === 'guide' ? /^\/how-to\/[a-z0-9-]+$/ : /^\/compare\/[a-z0-9-]+$/);
    assert.ok(!/^\/how-to\/how-to-/.test(href), href);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, href);
    assert.equal((html.match(/<link rel="canonical"/g) || []).length, 1, href);
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}${href}">`), href);
    assert.equal(compare.visibleText(/<title>([\s\S]*?)<\/title>/.exec(html)[1]), data.title, href);
    assert.ok(data.title.length <= 60, `${href} title is ${data.title.length} characters`);
    assert.ok(data.description.length >= 50 && data.description.length <= 160, `${href} description is ${data.description.length} characters`);
    assert.equal(meta(html, 'description'), data.description, href);
    assert.equal(meta(html, 'og:url'), ORIGIN + href, href);
    assert.equal(page.lastmod, data.updated, href);
    const main = mainOf(html);
    const text = compare.visibleText(main);
    assert.match(main, new RegExp(`Last updated <time datetime="${data.updated}">`), href);
    const [article, faq, crumbs] = jsonLd(html);
    assert.equal(article.headline, data.title, href);
    assert.equal(article.dateModified, data.updated, href);
    assert.equal(article.author.name, 'Rohit Ghumare', href);
    assert.equal(faq.mainEntity.length, data.faq.length, href);
    const visible = Array.from(/<section class="hub-section hub-faq"[\s\S]*?<\/section>/.exec(main)[0].matchAll(/<h3>([\s\S]*?)<\/h3><p>([\s\S]*?)<\/p>/g), match => [compare.visibleText(match[1]), compare.visibleText(match[2])]);
    assert.deepEqual(faq.mainEntity.map(item => [item.name, item.acceptedAnswer.text]), visible, href);
    assert.deepEqual(crumbs.itemListElement.map(item => item.item), [`${ORIGIN}/`, ORIGIN + entry.kind.base, ORIGIN + href], href);
    assert.equal(crumbs.itemListElement[2].name, data.title, href);
    const links = Array.from(main.matchAll(/<a href="(\/learn\/[^"#?]+)[^"]*">([\s\S]*?)<\/a>/g));
    for (const [, target] of links) assert.ok(lessons.has(target), `${href} links ${target}`);
    for (const lesson of data.lessons) assert.ok(links.some(([, target]) => target === lessonCleanPath(lesson)), `${href} does not link ${lesson}`);
    const learn = /<h2 id="learn-it-by-building"[\s\S]*?<\/section>/.exec(main);
    assert.ok(learn, href);
    for (const [, target, label] of learn[0].matchAll(/<a href="(\/learn\/[^"]+)">([\s\S]*?)<\/a>/g)) assert.equal(compare.visibleText(label), lessons.get(target), `${href} ${target}`);
    assert.equal(main.includes('<h2 id="sources">Sources</h2>'), data.sources.length > 0, href);
    for (const sourceUrl of data.sources) assert.ok(main.includes(`<a href="${sourceUrl.replace(/&/g, '&amp;')}" target="_blank" rel="noopener">`), `${href} ${sourceUrl}`);
    if (entry.kind.type === 'comparison') assert.match(main, /<div class="table-wrap"><table>/, href);
    assert.ok(!main.includes('{{faq}}') || /<pre>[\s\S]*\{\{faq\}\}/.test(main), href);
    if (data.searches_source) assert.ok(!text.includes(data.searches_source), href);
    assert.ok(!/\b(?:searches|difficulty|phrase|searches_date|searches_source):/.test(text), href);
    assert.doesNotMatch(html, /href="[^"]*lesson\?path=/, href);
  }
  for (const kind of Object.values(compare.KINDS)) {
    const members = entries.filter(page => page.entry.kind === kind);
    if (!members.length) continue;
    const index = built.pages.find(page => page.href === kind.base);
    assert.ok(index.html.length > 0 && index.html.includes(`<link rel="canonical" href="${ORIGIN}${kind.base}">`));
    assert.ok(/<title>[^<]{20,60}<\/title>/.test(index.html), kind.base);
    for (const page of members) {
      assert.ok(mainOf(index.html).includes(`<a href="${page.href}">`), page.href);
      assert.ok(compare.visibleText(mainOf(index.html)).includes(page.entry.data.description), page.href);
      assert.ok(built.files.has(`agent-pages${page.href}.md`), page.href);
    }
    const markdown = built.files.get(`agent-pages${kind.base}/index.md`);
    assert.ok(markdown, kind.base);
    for (const [id, label, example] of kind.picks) {
      const href = `${kind.base}/${id}`;
      assert.ok(members.some(page => page.href === href), href);
      assert.ok(compare.visibleText(mainOf(index.html)).includes(label), label);
      assert.ok(compare.visibleText(mainOf(index.html)).includes(example), example);
      assert.ok(markdown.includes(`[${label}](${ORIGIN}${href}) · ${example}`), href);
    }
    for (const group of kind.groups) {
      assert.ok(index.html.includes(`href="${kind.base}#${group.id}"`), group.id);
      assert.ok(index.html.includes(`id="${group.id}"`), group.id);
    }
  }
  const comparisons = entries.filter(page => page.type === 'comparison');
  const courses = comparisons.filter(page => page.entry.data.group === 'courses');
  const concepts = comparisons.filter(page => page.entry.data.group !== 'courses');
  assert.ok(courses.length > 0 && concepts.length > 0);
  for (const page of concepts) assert.ok((page.html.match(/<pre\b/g) || []).length >= 2, `${page.href} is listed with code for both sides and needs two code blocks`);
  const indexMain = mainOf(built.pages.find(page => page.href === '/compare').html);
  const section = id => new RegExp(`<section class="hub-section" aria-labelledby="${id}"><h2 id="${id}">([^<]+)</h2>([\\s\\S]*?)</section>`).exec(indexMain);
  assert.equal(section('concepts')[1], 'Concepts and tools');
  assert.equal(section('courses')[1], 'Courses and learning paths');
  assert.deepEqual(Array.from(section('concepts')[2].matchAll(/<a href="([^"]+)">/g), match => match[1]), concepts.map(page => page.href));
  assert.deepEqual(Array.from(section('courses')[2].matchAll(/<a href="([^"]+)">/g), match => match[1]), courses.map(page => page.href));
  const [collection] = jsonLd(built.pages.find(page => page.href === '/compare').html);
  assert.deepEqual(collection.mainEntity.itemListElement.map(item => item.url), concepts.concat(courses).map(page => ORIGIN + page.href));
  for (const text of [compare.KINDS.comparison.indexLede, compare.KINDS.comparison.indexDescription(comparisons.length)]) {
    assert.match(text, /[Cc]oncept and tool pages (?:also have|add) (?:runnable )?code for both sides/);
    assert.doesNotMatch(text, /Each (?:page )?has a table, (?:runnable )?code/);
  }
  const markdownIndex = built.files.get('agent-pages/compare/index.md');
  assert.ok(markdownIndex.indexOf('## Concepts and tools') > 0 && markdownIndex.indexOf('## Concepts and tools') < markdownIndex.indexOf('## Courses and learning paths'));
  assert.doesNotMatch(mainOf(built.pages.find(page => page.href === '/how-to').html), /id="concepts"|id="courses"/);
});

test('the curriculum head-to-head pages expose buyer decisions and evidence in HTML and Markdown', () => {
  const built = compare.buildCompare({ version: false });
  const overview = built.pages.find(page => page.href === '/compare/best-free-ai-engineering-courses');
  const index = built.pages.find(page => page.href === '/compare');
  for (const slug of [
    'aiefs-vs-fastai',
    'aiefs-vs-hugging-face-llm-course',
    'aiefs-vs-karpathy-zero-to-hero',
    'aiefs-vs-deeplearning-ai',
    'aiefs-vs-microsoft-generative-ai-for-beginners',
  ]) {
    const href = `/compare/${slug}`;
    const page = built.pages.find(item => item.href === href);
    assert.ok(page, href);
    assert.equal(page.entry.data.group, 'courses', href);
    const lead = /<p class="hub-lede">([\s\S]*?)<\/p>/.exec(mainOf(page.html))[1];
    assert.match(lead, /^Choose AI Engineering from Scratch if .*Choose .* if .*If /, href);
    const markdown = built.files.get(`agent-pages/compare/${slug}.md`);
    for (const section of ['Do the same job:', 'What changes the decision?', 'Price for the same four-week study block', 'What switching involves', 'Research and verification']) {
      assert.ok(mainOf(page.html).includes(section), `${href} HTML: ${section}`);
      assert.ok(markdown.includes(`## ${section}`), `${href} Markdown: ${section}`);
    }
    assert.match(markdown, /\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|/, href);
    for (const listing of [index, overview]) assert.ok(mainOf(listing.html).includes(`href="${href}"`), `${listing.href} links ${href}`);
  }
});

test('the cross-link map names the lessons and glossary terms each page belongs to', t => {
  assert.deepEqual(compare.comparisonSides('RAG vs Fine-Tuning: When to Use Each'), ['RAG', 'Fine-Tuning']);
  assert.deepEqual(compare.comparisonSides('Supervised vs Unsupervised Learning: Key Differences'), ['Supervised', 'Unsupervised Learning', 'Supervised Learning']);
  assert.deepEqual(compare.comparisonSides('How to Build an AI Agent'), []);
  const root = fixture(t, { 'compare/first-vs-second.md': source(), 'compare/guides/how-to-do-it.md': source({ slug: 'how-to-do-it', type: 'guide' }) });
  const terms = [{ term: 'First (Primary Thing)', slug: 'first-primary-thing', aliases: [] }, { term: 'Sequel', slug: 'sequel', aliases: ['second'] }, { term: 'Third', slug: 'third', aliases: [] }];
  const { map } = compare.buildCompare({ root, siteDir: __dirname, version: false, terms });
  const link = { href: '/compare/first-vs-second', title: 'First vs Second: Which to Use', type: 'comparison' };
  const guide = { href: '/how-to/do-it', title: 'First vs Second: Which to Use', type: 'guide' };
  assert.deepEqual(map.terms, { 'first-primary-thing': [link], sequel: [link] });
  assert.deepEqual(map.lessons, { 'phases/01-alpha/01-first-thing': [link, guide], 'phases/01-alpha/02-second-thing': [link, guide] });
  assert.deepEqual(map.pages[0], { ...link, description: 'First does one job and Second does another. A table, code and lessons.', updated: '2026-11-30', lessons: ['phases/01-alpha/01-first-thing', 'phases/01-alpha/02-second-thing'], terms: [{ slug: 'first-primary-thing', href: '/glossary/first-primary-thing' }, { slug: 'sequel', href: '/glossary/sequel' }] });
  assert.deepEqual(map.pages[1].terms, []);

  const real = compare.buildCompare({ version: false }).map;
  const hrefs = new Set(real.pages.map(page => page.href));
  for (const [lesson, links] of Object.entries(real.lessons)) {
    assert.ok(fs.existsSync(path.join(ROOT, lesson, 'docs', 'en.md')), lesson);
    for (const item of links) assert.ok(hrefs.has(item.href), item.href);
  }
  for (const links of Object.values(real.terms)) for (const item of links) assert.equal(item.type, 'comparison');
});

test('writing prunes stale pages and leaves other hub folders alone', t => {
  const root = fixture(t, { 'compare/first-vs-second.md': source() });
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-compare-site-'));
  t.after(() => fs.rmSync(siteDir, { recursive: true, force: true }));
  for (const name of ['hubs/compare/old-page.html', 'hubs/how-to/old-guide.html', 'hubs/index/how-to.html', 'hubs/index/other.html', 'hubs/glossary/term.html', 'agent-pages/compare/old-page.md', 'agent-pages/index.md']) {
    fs.mkdirSync(path.dirname(path.join(siteDir, name)), { recursive: true });
    fs.writeFileSync(path.join(siteDir, name), 'old');
  }
  compare.writeCompare({ root, siteDir, version: false, terms: [] });
  const exists = name => fs.existsSync(path.join(siteDir, name));
  for (const name of ['hubs/compare/first-vs-second.html', 'hubs/index/compare.html', 'agent-pages/compare/first-vs-second.md', 'agent-pages/compare/index.md', 'hubs/index/other.html', 'hubs/glossary/term.html', 'agent-pages/index.md', 'compare-map.json']) assert.ok(exists(name), name);
  for (const name of ['hubs/compare/old-page.html', 'hubs/how-to/old-guide.html', 'hubs/index/how-to.html', 'agent-pages/compare/old-page.md']) assert.ok(!exists(name), name);
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(siteDir, 'compare-map.json'), 'utf8'))), ['pages', 'lessons', 'terms']);
  assert.deepEqual(collectPages(siteDir).filter(page => page.type === 'Comparison').map(page => page.url), ['/compare/first-vs-second']);
  assert.ok(SOURCES.some(item => item.dir === 'hubs/how-to' && item.url('do-it') === '/how-to/do-it'));
});

test('AI infrastructure comparisons publish decision and evidence sections in both formats', () => {
  const built = compare.buildCompare({ version: false });
  const index = built.pages.find(page => page.href === '/compare');
  for (const slug of [
    'pgvector-vs-pinecone', 'qdrant-vs-weaviate', 'milvus-vs-qdrant', 'chroma-vs-lancedb',
    'vllm-vs-tgi', 'vllm-vs-tensorrt-llm', 'llama-cpp-vs-ollama', 'ray-serve-vs-triton',
    'ragas-vs-deepeval', 'promptfoo-vs-deepeval', 'inspect-ai-vs-lm-evaluation-harness',
    'langfuse-vs-langsmith', 'arize-phoenix-vs-langfuse',
  ]) {
    const href = `/compare/${slug}`;
    const page = built.pages.find(item => item.href === href);
    assert.ok(page, href);
    assert.equal(page.entry.data.group, 'concepts', href);
    assert.ok(mainOf(index.html).includes(`href="${href}"`), href);
    const html = mainOf(page.html);
    const markdown = built.files.get(`agent-pages/compare/${slug}.md`);
    assert.match(html, /<p class="hub-lede">Choose .* if .*Choose .* if .*Switching /, href);
    for (const heading of ['Do the same job:', 'What changes the decision?', 'Price for the same workload', 'What switching involves', 'Research and verification']) {
      assert.ok(html.includes(heading), `${href} HTML: ${heading}`);
      assert.ok(markdown.includes(`## ${heading}`), `${href} Markdown: ${heading}`);
    }
    assert.match(markdown, /\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|/, href);
  }
});

test('the compare sitemap lists clean URLs with the updated date and joins the sitemap index list', t => {
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-compare-sitemap-'));
  t.after(() => fs.rmSync(siteDir, { recursive: true, force: true }));
  const pages = compare.comparePages();
  const names = writeHubSitemaps({ phasePages: [], termPages: [], comparePages: pages }, siteDir);
  assert.deepEqual(names, ['sitemap-compare.xml']);
  const xml = fs.readFileSync(path.join(siteDir, 'sitemap-compare.xml'), 'utf8');
  const urls = Array.from(xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g), match => [match[1], match[2]]);
  assert.deepEqual(urls, pages.map(page => [ORIGIN + page.href, page.lastmod]));
  assert.equal((xml.match(/<url>/g) || []).length, pages.length);
  for (const [loc, lastmod] of urls) {
    assert.match(loc, /^https:\/\/aiengineeringfromscratch\.com\/(?:compare|how-to)(?:\/[a-z0-9-]+)?$/);
    assert.match(lastmod, /^\d{4}-\d{2}-\d{2}$/);
  }
  const built = compare.buildCompare({ version: false });
  assert.deepEqual(pages.map(page => [page.href, page.lastmod, page.type]), built.pages.map(page => [page.href, page.lastmod, page.type]));
  const index = pages.find(page => page.href === '/compare');
  assert.equal(index.lastmod, pages.filter(page => page.type === 'comparison').map(page => page.lastmod).sort().pop());
});

test('routes serve the new pages without colliding with existing ones', async t => {
  for (const name of ['compare', 'how-to']) {
    assert.equal(fs.existsSync(path.join(__dirname, name)), false, `a site/${name} folder would shadow the /${name} route`);
    assert.equal(fs.existsSync(path.join(__dirname, `${name}.html`)), false, `site/${name}.html would sit beside the /${name} route`);
    const markdownIndex = config.rewrites.findIndex(rule => rule.source === `/${name}` && rule.has);
    const htmlIndex = config.rewrites.findIndex(rule => rule.source === `/${name}` && !rule.has);
    const markdownPage = config.rewrites.findIndex(rule => rule.source === `/${name}/:page([a-z0-9-]+)` && rule.has);
    const htmlPage = config.rewrites.findIndex(rule => rule.source === `/${name}/:page([a-z0-9-]+)` && !rule.has);
    assert.ok(markdownIndex >= 0 && markdownIndex < htmlIndex, name);
    assert.ok(markdownPage >= 0 && markdownPage < htmlPage, name);
    assert.equal(config.rewrites[htmlIndex].destination, `/hubs/index/${name}.html`);
    assert.equal(config.rewrites[htmlPage].destination, `/hubs/${name}/:page.html`);
    assert.equal(config.rewrites[markdownPage].destination, `/agent-pages/${name}/:page.md`);
    assert.ok(config.redirects.some(rule => rule.source === `/hubs/${name}/:page([a-z0-9-]+).html` && rule.destination === `/${name}/:page` && rule.permanent));
    assert.ok(htmlPage < config.rewrites.findIndex(rule => rule.source === '/api/:missing*'));
    for (const rule of config.routes) assert.ok(!new RegExp(`^${rule.src}$`).test(`/${name}/some-page`) && !new RegExp(`^${rule.src}$`).test(`/${name}`), `${rule.src} takes /${name}`);
    for (const rule of config.redirects) {
      if (rule.source.startsWith('/hubs/')) continue;
      const pattern = new RegExp(`^${rule.source.replace(/:\w+\(([^)]+)\)/g, '($1)').replace(/:\w+\*?/g, '[^/]+')}$`);
      assert.ok(!pattern.test(`/${name}`) && !pattern.test(`/${name}/some-page`), `${rule.source} redirects /${name}`);
    }
  }
  assert.ok(config.redirects.some(rule => rule.source === '/hubs/index/:page(compare|how-to).html' && rule.destination === '/:page' && rule.permanent));
  assert.ok(config.routes.some(rule => new RegExp(`^${rule.src}$`).test('/guides/some-guide')), '/guides/<slug> still belongs to the writing mirror');
  const steps = config.buildCommand.split(' && ');
  assert.ok(config.buildCommand.length <= 256, 'Vercel rejects a build command over 256 characters');
  assert.ok(steps.indexOf('node site/build.js') >= 0 && steps.indexOf('node site/build.js') < steps.indexOf('node site/build-search.js'));

  const wrote = !fs.existsSync(path.join(__dirname, 'hubs', 'compare'));
  if (wrote) compare.writeCompare();
  const { createServer } = require('../scripts/serve-agent-site');
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const pages = compare.comparePages();
  for (const page of pages) {
    const file = page.type.endsWith('-index') ? `hubs/index/${page.href.slice(1)}.html` : `hubs${page.href}.html`;
    const response = await fetch(base + page.href);
    assert.equal(response.status, 200, page.href);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(response.headers.get('vary'), /Accept/);
    assert.equal(await response.text(), fs.readFileSync(path.join(__dirname, file), 'utf8'), page.href);
    const markdownResponse = await fetch(base + page.href, { headers: { Accept: 'text/markdown' } });
    assert.equal(markdownResponse.status, 200, page.href);
    assert.match(markdownResponse.headers.get('content-type'), /text\/markdown/);
    assert.match(await markdownResponse.text(), new RegExp(`^# [\\s\\S]+?Canonical page: ${ORIGIN}${page.href}\\n`));
    const raw = await fetch(`${base}/${file}`, { redirect: 'manual' });
    assert.equal(raw.status, 308, file);
    assert.equal(raw.headers.get('location'), page.href);
  }
  for (const missing of ['/compare/no-such-comparison', '/how-to/no-such-guide', '/compare/index', '/how-to/how-to-build-an-ai-agent']) {
    assert.equal((await fetch(base + missing)).status, 404, missing);
  }
  assert.equal((await fetch(`${base}/how-to-learn`)).status, 200);
  const guides = await fetch(`${base}/guides`, { redirect: 'manual' });
  assert.equal(guides.status, 308);
  assert.equal(guides.headers.get('location'), '/blogs');
});

test('the worked search, classification and agent examples print the published results', { skip: spawnSync('python3', ['--version']).status !== 0 }, () => {
  const examples = {
    'bm25-vs-vector-search': 2,
    'cosine-similarity-vs-dot-product': 2,
    'precision-vs-recall': 2,
    'guides/how-to-build-a-rag-pipeline': 1,
    'guides/how-to-chunk-documents-for-rag': 1,
    'guides/how-to-evaluate-rag': 1,
    'guides/how-to-choose-a-classification-threshold': 1,
    'guides/how-to-test-an-ai-agent': 1,
  };
  for (const [slug, count] of Object.entries(examples)) {
    const source = fs.readFileSync(path.join(ROOT, 'compare', `${slug}.md`), 'utf8');
    const pairs = Array.from(source.matchAll(/```python\n([^`]+)```\n\n```text\n([^`]+)```/g));
    assert.equal(pairs.length, count, slug);
    for (const [, program, output] of pairs) {
      const result = spawnSync('python3', ['-I', '-c', program], { encoding: 'utf8', timeout: 5000 });
      assert.equal(result.status, 0, `${slug} ${result.stderr}`);
      assert.equal(result.stdout, output, slug);
    }
  }
});

test('the calculator examples print what their pages show, report tool errors and keep precision', { skip: spawnSync('python3', ['--version']).status !== 0 }, () => {
  const example = function (file) {
    const text = fs.readFileSync(path.join(ROOT, 'compare', file), 'utf8');
    const match = /```python\n((?:(?!```)[\s\S])*?def calculator\((?:(?!```)[\s\S])*?)```\n\n```text\n([\s\S]*?)```/.exec(text);
    assert.ok(match, file);
    return { source: match[1], shown: match[2] };
  };
  const run = function (source) {
    const result = spawnSync('python3', ['-I', '-c', source], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  const swap = function (source, from, to) {
    assert.equal(source.split(from).length, 2, from);
    return source.replace(from, to);
  };
  const loop = example('agentic-ai-vs-generative-ai.md');
  const agent = example('guides/how-to-build-an-ai-agent.md');
  assert.equal(run(loop.source), loop.shown);
  assert.equal(run(agent.source), agent.shown);

  assert.equal(run(swap(loop.source, '"1200 * 0.15"', '"2 ** 3"')), [
    'calculator(2 ** 3) -> error: ValueError: only numbers, + - * / and parentheses are allowed',
    'I could not work out the price. The calculator said error: ValueError: only numbers, + - * / and parentheses are allowed',
    '',
  ].join('\n'), 'a rejected call reaches the model, which reports the failure instead of a price');
  assert.match(run(swap(agent.source, '"(1200 - 1000) / 1000 * 100"', '"2 ** 3"')), /\n {5}tool: error: ValueError: only numbers, \+ - \* \/ and parentheses are allowed\n/);

  assert.match(run(swap(agent.source, '"(1200 - 1000) / 1000 * 100"', '"1 / 1000"')), /\n {5}tool: 0\.001\n/);
  assert.equal(run(swap(loop.source, '"1200 * 0.15"', '"1 / 1000"')).split('\n')[0], 'calculator(1 / 1000) -> 0.001');
});
