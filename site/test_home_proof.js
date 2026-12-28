'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  MARKERS, compactCount, formatCount, parseSponsors, readPageViews, renderHomeSponsors, renderViews, syncHomeProof,
} = require('./home-proof.js');
const { pageMarkdown } = require('./build-agents.js');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const homepage = read('site/index.html');
const sponsorsPage = read('site/sponsors.html');
const sponsorsMarkdown = read('SPONSORS.md');
const stats = JSON.parse(read('site/stats.json'));

function between(text, [start, end]) {
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  assert.ok(from >= 0 && to > from, `missing ${start}`);
  return text.slice(from + start.length, to);
}

function cssRules(html) {
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n');
  return [...css.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(match => ({ selector: match[1].trim(), body: match[2] }));
}

const NEW_BLOCKS = /home-views|home-badge|home-sponsor|sponsor-views/;

test('the page views stat shows the all-time figure from stats.json, compact with the exact number in its title', () => {
  const views = readPageViews();
  assert.deepEqual(views, { views: stats.pageViewsAllTime, updated: stats.pageViewsAllTimeUpdated });
  assert.match(stats.pageViewsAllTimeSource, /entered by hand/);
  for (const [html, marker] of [[homepage, MARKERS.views], [sponsorsPage, MARKERS.pitch]]) {
    const block = between(html, marker);
    assert.ok(block.includes(`<abbr title="${formatCount(stats.pageViewsAllTime)} page views, all time, as of ${stats.pageViewsAllTimeUpdated}">${compactCount(stats.pageViewsAllTime)}</abbr>`));
    assert.ok(block.includes('<span>page views, all time</span>'));
    assert.ok(block.includes(`<small>as of ${stats.pageViewsAllTimeUpdated}</small>`));
  }
  assert.equal(compactCount(6723000), '6.7M');
  assert.equal(compactCount(5000000), '5M');
  assert.equal(compactCount(181995), '182K');
  assert.ok(pageMarkdown(homepage, 'index.html').includes('6.7M'));
});

test('the page views stat renders nothing without a figure and a date', () => {
  assert.equal(renderViews(null, 'home-views', ''), '');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'home-proof-'));
  try {
    fs.writeFileSync(path.join(dir, 'index.html'), homepage);
    fs.writeFileSync(path.join(dir, 'sponsors.html'), sponsorsPage);
    for (const data of [{ pageViews30d: 10, updated: '2026-01-01' }, { pageViewsAllTime: 5000000 }, { pageViewsAllTime: '5M', pageViewsAllTimeUpdated: '2026-01-01' }]) {
      fs.writeFileSync(path.join(dir, 'stats.json'), JSON.stringify(data));
      assert.equal(readPageViews(path.join(dir, 'stats.json')), null);
      syncHomeProof({ siteDir: dir, root });
      assert.equal(between(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), MARKERS.views).trim(), '');
      assert.equal(between(fs.readFileSync(path.join(dir, 'sponsors.html'), 'utf8'), MARKERS.pitch).trim(), '');
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('no stat pills, star chip, or repo counts remain', () => {
  for (const html of [homepage, sponsorsPage]) {
    assert.doesNotMatch(html, /proof-pill|data-proof=|home-proof|home-sponsors-reach|GitHub stars<\/span>/);
  }
  assert.equal(fs.existsSync(path.join(root, 'site/repo-stats.json')), false);
  assert.doesNotMatch(read('site/prebuild.js'), /repo-stats/);
});

test('the sponsor row renders from SPONSORS.md with sponsored links, no prices, and one small slot', () => {
  const sponsors = parseSponsors(sponsorsMarkdown);
  assert.ok(sponsors.length >= 1);
  const block = between(homepage, MARKERS.sponsors);
  assert.equal(block.trim(), renderHomeSponsors(sponsorsMarkdown).trim());
  for (const sponsor of sponsors) {
    assert.ok(block.includes(`href="${sponsor.url}" target="_blank" rel="sponsored noopener"`), sponsor.name);
    assert.ok(block.includes(`<span class="home-sponsor-name">${sponsor.name}</span>`), sponsor.name);
    assert.ok(block.includes(sponsor.description), sponsor.name);
    assert.ok(block.includes(`src="${sponsor.logo}"`), sponsor.name);
  }
  for (const [, href, rest] of block.matchAll(/<a\b[^>]*href="(https?:[^"]+)"([^>]*)>/g)) {
    assert.match(rest, /rel="[^"]*\bsponsored\b[^"]*"/, href);
  }
  const section = homepage.match(/<section class="home-sponsors container"[\s\S]*?<\/section>/)[0];
  assert.doesNotMatch(section, /\$\s?\d|\/mo\b|Backer|Bronze|Silver|Gold|Platinum|Diamond|Title Partner/);
  const slots = [...section.matchAll(/<a class="home-sponsor-slot" href="sponsors\.html">([\s\S]*?)<\/a>/g)];
  assert.equal(slots.length, 1);
  assert.match(slots[0][1], /^Your logo here <span aria-hidden="true">·<\/span> Become a sponsor/);
  const slot = cssRules(homepage).find(rule => rule.selector === '.home-sponsor-slot').body;
  assert.match(slot, /display: inline-flex;/);
  assert.match(slot, /min-height: 44px;/);
  assert.doesNotMatch(slot, /\bheight: (?:[5-9]\d|\d{3,})px/);
  for (const [, tag] of block.matchAll(/(<img\b[^>]*>)/g)) {
    assert.match(tag, /\bwidth="\d+"/, tag);
    assert.match(tag, /\balt=""/, tag);
  }
  assert.match(homepage, /\.home-sponsor-logo\s*\{[^}]*height: 32px;/);
});

test('the scrolling company and university logos sit between the introduction and curriculum', () => {
  const intro = between(homepage, ['id="what-is-ai-engineering"', 'id="contents"']);
  assert.ok(intro.includes('data-marquee'), 'the logo strip must appear before the curriculum');
  assert.equal(homepage.match(/\sdata-marquee\b/g)?.length, 1);
});

test('the agents row is the original chip row and caption', () => {
  const install = homepage.match(/<div class="masthead-install-agents" aria-label="Works with any coding agent">([\s\S]*?)<\/div>/);
  assert.ok(install);
  assert.equal((install[1].match(/<span class="agent-chip">/g) || []).length, 4);
  for (const name of ['>Claude</span>', '>Cursor</span>', '>Codex</span>', '>+ any SKILL.md agent</span>']) assert.ok(install[1].includes(name), name);
  assert.ok(homepage.includes('<p class="masthead-install-caption reveal" style="--stagger-delay: 160ms;">Your agent becomes your tutor: placement quiz, personalized path, lessons taught interactively in your terminal. <a href="skills.html">How it works <span aria-hidden="true">→</span></a></p>'));
  assert.doesNotMatch(homepage, /home-agent|Everything here works with your AI agent too/);
  const keys = JSON.parse(read('site/ui-strings.json')).keys;
  assert.ok(keys.includes('Your agent becomes your tutor: placement quiz, personalized path, lessons taught interactively in your terminal.'));
  assert.ok(!keys.includes('Everything here works with your AI agent too.'));
});

test('new blocks follow the motion, hover, and legibility rules', () => {
  for (const file of ['site/index.html', 'site/sponsors.html', 'site/style.css']) {
    assert.doesNotMatch(read(file), /transition:\s*all\b/, file);
  }
  for (const [file, html] of [['index.html', homepage], ['sponsors.html', sponsorsPage]]) {
    const rules = cssRules(html).filter(rule => NEW_BLOCKS.test(rule.selector));
    assert.ok(rules.length >= 4, file);
    for (const rule of rules) {
      for (const [, size] of rule.body.matchAll(/font-size:\s*([\d.]+)rem/g)) {
        assert.ok(Number(size) * 16 >= 11, `${file} ${rule.selector} font-size ${size}rem is below 11px`);
      }
      if (/:hover/.test(rule.selector)) assert.doesNotMatch(rule.body, /transform/, rule.selector);
      if (/:active/.test(rule.selector) && /transform/.test(rule.body)) assert.match(rule.body, /transform: (?:scale\(0\.97\)|none)/, rule.selector);
      const transition = rule.body.match(/transition:([^;]+);/);
      if (transition) {
        assert.doesNotMatch(transition[1], /\ball\b|\b(?:width|height|top|left|margin|padding)\b/, rule.selector);
        if (/transform/.test(transition[1])) assert.match(transition[1], /transform var\(--motion-press\) var\(--ease-out\)/, rule.selector);
      }
    }
  }
  const ungated = homepage.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n    \}/g, '');
  assert.doesNotMatch(ungated, /\.home-sponsor-[\w-]+:hover/);
  const reduced = [...homepage.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n    \}/g)].map(match => match[1]).join('\n');
  assert.match(reduced, /\.home-sponsor-slot:active \{ transform: none; \}/);
  const style = read('site/style.css');
  assert.match(style, /--ease-out: cubic-bezier\(0\.23, 1, 0\.32, 1\)/);
  assert.match(style, /--motion-press: 160ms/);
});

test('the primary call to action comes before the new blocks and the hero is unchanged', () => {
  const cta = homepage.indexOf('id="mastheadStart"');
  assert.ok(cta < homepage.indexOf(MARKERS.views[0]));
  assert.ok(cta < homepage.indexOf('class="home-badges reveal"'));
  assert.ok(cta < homepage.indexOf('class="home-sponsors container"'));
  assert.match(homepage, /<h1 class="manual-title">AI Engineering<br>from Scratch<\/h1>/);
  assert.match(homepage, /<title>AI Engineering from Scratch \| Free AI Engineering Course<\/title>/);
  const jsonLd = homepage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(jsonLd, /"sponsor"|interactionStatistic|Organization/);
});

test('the homepage shows theme-aware Product Hunt and Star History rank badges', () => {
  const block = homepage.match(/<div class="home-badges reveal"[\s\S]*?<\/div>/);
  assert.ok(block, 'home badges block is missing');
  assert.ok(block[0].includes('https://www.producthunt.com/products/ai-engineering-from-scratch'));
  assert.ok(block[0].includes('https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1369654&amp;theme=light'));
  assert.ok(block[0].includes('https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1369654&amp;theme=dark'));
  assert.ok(block[0].includes('https://www.star-history.com/rohitg00/ai-engineering-from-scratch'));
  assert.ok(block[0].includes('https://api.star-history.com/badge?repo=rohitg00/ai-engineering-from-scratch&amp;type=rank"'));
  assert.ok(block[0].includes('https://api.star-history.com/badge?repo=rohitg00/ai-engineering-from-scratch&amp;type=rank&amp;theme=dark'));
  const anchors = [...block[0].matchAll(/<a\b([^>]*)>/g)];
  assert.equal(anchors.length, 2);
  for (const [, attrs] of anchors) {
    assert.match(attrs, /target="_blank"/);
    assert.match(attrs, /rel="noopener"/);
  }
  const imgs = [...block[0].matchAll(/<img\b([^>]*)>/g)];
  assert.equal(imgs.length, 4);
  for (const [, attrs] of imgs) {
    assert.match(attrs, /\bwidth="\d+"/);
    assert.match(attrs, /\bheight="\d+"/);
    assert.match(attrs, /\balt="[^"]+"/);
  }
  const ungated = homepage.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n    \}/g, '');
  assert.doesNotMatch(ungated, /\.home-badge:hover/);
  const reduced = [...homepage.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n    \}/g)].map(match => match[1]).join('\n');
  assert.match(reduced, /\.home-badge:active \{ transform: none; \}/);
});
