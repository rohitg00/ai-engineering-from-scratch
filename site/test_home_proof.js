'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const { parseReadme, parseRoadmap } = require('./build.js');
const { programmingLanguages } = require('./course-facts.js');
const {
  formatCount, isCapped, parseSponsors, parseTiers, logoTiers, proofStats, quizQuestionCount,
  readRepoStats, renderHomeSponsors, MARKERS,
} = require('./home-proof.js');
const { collectRepoStats, countHumanContributors } = require('./fetch-repo-stats.js');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const homepage = read('site/index.html');
const sponsorsPage = read('site/sponsors.html');
const sponsorsMarkdown = read('SPONSORS.md');

function between(text, [start, end]) {
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  assert.ok(from >= 0 && to > from, `missing ${start}`);
  return text.slice(from + start.length, to);
}

function expectedNumbers() {
  const phases = parseReadme(read('README.md'), parseRoadmap(read('ROADMAP.md')));
  const manuals = fs.readdirSync(path.join(root, 'manuals'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && fs.existsSync(path.join(root, 'manuals', entry.name, 'manual.json')))
    .filter(entry => JSON.parse(read(`manuals/${entry.name}/manual.json`)).status === 'ready').length;
  const quiz = fs.readdirSync(path.join(root, 'phases')).flatMap(phase => {
    const dir = path.join(root, 'phases', phase);
    return fs.statSync(dir).isDirectory() ? fs.readdirSync(dir).map(lesson => path.join(dir, lesson, 'quiz.json')) : [];
  }).filter(file => fs.existsSync(file)).reduce((sum, file) => {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return sum + (Array.isArray(data) ? data : data.questions).length;
  }, 0);
  const repo = JSON.parse(read('site/repo-stats.json'));
  return {
    stars: repo.stars,
    forks: repo.forks,
    contributors: repo.contributors,
    lessons: phases.reduce((sum, phase) => sum + phase.lessons.length, 0),
    phases: phases.length,
    languages: programmingLanguages(root).length,
    'quiz-questions': quiz,
    manuals,
  };
}

function cssRules(html) {
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(match => match[1]).join('\n');
  return [...css.replace(/@media[^{]*\{/g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(match => ({ selector: match[1].trim(), body: match[2] }));
}

const NEW_BLOCKS = /home-proof|proof-pill|home-agent|home-sponsor|sponsor-proof/;

test('every displayed proof number equals the value computed from its source', () => {
  const expected = expectedNumbers();
  for (const [file, html] of [['index.html', homepage], ['sponsors.html', sponsorsPage]]) {
    assert.doesNotMatch(html, /<\/strong><span>/, file);
    const shown = [...html.matchAll(/data-proof="([a-z-]+)">([^<]*)</g)];
    assert.ok(shown.length >= 8, file);
    for (const [, key, text] of shown) {
      assert.ok(key in expected, `${file} shows unknown proof ${key}`);
      assert.match(text, /^\d{1,3}(?:,\d{3})*(?: GitHub stars)?$/, `${file} ${key}`);
      assert.equal(text.replace(/ GitHub stars$/, ''), formatCount(expected[key]), `${file} ${key}`);
    }
    assert.deepEqual([...new Set(shown.map(match => match[1]))].sort(), Object.keys(expected).sort(), file);
  }
  assert.equal(quizQuestionCount(root), expected['quiz-questions']);
});

test('proof numbers come from the build, never hand-typed values or learner counts', () => {
  const stats = proofStats({ lessons: 1, phases: 2, manuals: 3, root, repo: null });
  assert.deepEqual(stats.map(stat => stat.key), ['lessons', 'phases', 'languages', 'quiz-questions', 'manuals']);
  assert.equal(formatCount(1371866), '1,371,866');
  const block = between(homepage, MARKERS.proof);
  assert.doesNotMatch(block, /learner|visitor|reader|user/i);
  assert.match(homepage, /\.proof-pill strong\s*\{[^}]*font-variant-numeric: tabular-nums/);
  const repo = readRepoStats();
  assert.ok(repo, 'site/repo-stats.json must hold a valid snapshot');
  assert.match(sponsorsPage, new RegExp(`GitHub API on ${repo.fetched}`));
});

test('the GitHub snapshot counts human contributors and rejects bad responses', async () => {
  assert.equal(countHumanContributors([[{ type: 'User' }, { type: 'Bot' }], [{ type: 'User' }, { type: 'Anonymous' }]]), 2);
  const calls = [];
  const fetchImpl = async url => {
    calls.push(url);
    const body = url.includes('/contributors') ? [{ type: 'User' }, { type: 'Bot' }] : { stargazers_count: 10, forks_count: 4 };
    return { ok: true, json: async () => body };
  };
  const stats = await collectRepoStats({ fetchImpl, token: '', today: new Date('2026-12-08T00:00:00Z') });
  assert.deepEqual([stats.stars, stats.forks, stats.contributors, stats.fetched], [10, 4, 1, '2026-12-08']);
  assert.equal(calls.length, 2);
  await assert.rejects(collectRepoStats({ fetchImpl: async () => ({ ok: false, status: 403 }) }), /HTTP 403/);
  const bad = async url => ({ ok: true, json: async () => (url.includes('/contributors') ? [] : { stargazers_count: 'many' }) });
  await assert.rejects(collectRepoStats({ fetchImpl: bad }), /non-numeric/);
});

test('the homepage sponsor block renders from SPONSORS.md with sponsored links', () => {
  const sponsors = parseSponsors(sponsorsMarkdown);
  assert.ok(sponsors.length >= 1);
  const block = between(homepage, MARKERS.sponsors);
  assert.equal(block.trim(), renderHomeSponsors(sponsorsMarkdown).trim());
  for (const sponsor of sponsors) {
    assert.ok(block.includes(`href="${sponsor.url}" target="_blank" rel="sponsored noopener"`), sponsor.name);
    assert.ok(block.includes(`<span class="home-sponsor-name">${sponsor.name}</span>`), sponsor.name);
    assert.ok(block.includes(sponsor.description), sponsor.name);
  }
  for (const [, href, rest] of block.matchAll(/<a\b[^>]*href="(https?:[^"]+)"([^>]*)>/g)) {
    assert.match(rest, /rel="[^"]*\bsponsored\b[^"]*"/, href);
  }
  for (const tier of logoTiers(parseTiers(sponsorsMarkdown))) {
    assert.ok(block.includes(`>${tier.name}<`), tier.name);
    assert.ok(block.includes(`${tier.price}/mo`), tier.name);
  }
  assert.match(block, /href="sponsors\.html">[\s\S]*Want your logo here\?/);
  const jsonLd = homepage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.doesNotMatch(jsonLd, /"sponsor"|interactionStatistic|Organization/);
});

test('sponsor tiers on the pitch come from the policy tier ladder', () => {
  const tiers = parseTiers(sponsorsMarkdown);
  assert.deepEqual(tiers.map(tier => tier.name), ['Backer', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond / Title Partner']);
  const pitch = between(sponsorsPage, MARKERS.pitch);
  for (const tier of logoTiers(tiers)) assert.ok(pitch.includes(`<strong>${tier.name}</strong>`), tier.name);
  assert.ok(sponsorsPage.indexOf(MARKERS.pitch[0]) < sponsorsPage.indexOf('<!-- GENERATED:SPONSORS:START -->'));
});

test('agent tiles have accessible names, local artwork, and real destinations', () => {
  const tiles = [...homepage.matchAll(/<a class="home-agent-tile" href="([^"]+)" aria-label="([^"]+)">([\s\S]*?)<\/a>/g)];
  assert.equal(tiles.length, 5);
  for (const [, href, label, inner] of tiles) {
    const visible = inner.match(/<span class="home-agent-name">([^<]+)<\/span>/)[1];
    assert.ok(label.startsWith(visible), `${label} must start with ${visible}`);
    assert.match(inner, /<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">/);
    assert.doesNotMatch(inner, /<img|https?:\/\//);
    const [file, anchor] = href.split('#');
    const target = read(`site/${file}`);
    if (anchor) assert.match(target, new RegExp(`id="${anchor}"`), href);
  }
  assert.match(homepage, /class="home-agents-line"><strong>Everything here works with your AI agent too\.<\/strong>[^<]*<a href="skills\.html">See how/);
});

test('new blocks follow the motion, hover, and legibility rules', () => {
  for (const file of ['site/index.html', 'site/sponsors.html', 'site/style.css']) {
    assert.doesNotMatch(read(file), /transition:\s*all\b/, file);
  }
  for (const [file, html] of [['index.html', homepage], ['sponsors.html', sponsorsPage]]) {
    const rules = cssRules(html).filter(rule => NEW_BLOCKS.test(rule.selector));
    assert.ok(rules.length > 5, file);
    for (const rule of rules) {
      for (const [, size] of rule.body.matchAll(/font-size:\s*([\d.]+)rem/g)) {
        assert.ok(Number(size) * 16 >= 11, `${file} ${rule.selector} font-size ${size}rem is below 11px`);
      }
      assert.doesNotMatch(rule.body, /font-size:\s*(?:[0-9]|10)(?:\.\d+)?px/, `${file} ${rule.selector}`);
      if (/:hover/.test(rule.selector)) assert.doesNotMatch(rule.body, /transform/, rule.selector);
      if (/:active/.test(rule.selector) && /transform/.test(rule.body)) {
        assert.match(rule.body, /transform: (?:scale\(0\.97\)|none)/, rule.selector);
      }
      const transition = rule.body.match(/transition:([^;]+);/);
      if (transition) {
        assert.doesNotMatch(transition[1], /\ball\b/, rule.selector);
        assert.doesNotMatch(transition[1], /\b(?:width|height|top|left|margin|padding)\b/, rule.selector);
        if (/transform/.test(transition[1])) assert.match(transition[1], /transform var\(--motion-press\) var\(--ease-out\)/, rule.selector);
      }
    }
    const hoverBlocks = [...html.matchAll(/@media \(hover: hover\) and \(pointer: fine\) \{([\s\S]*?)\n    \}/g)].map(match => match[1]).join('\n');
    assert.match(hoverBlocks, /\.proof-pill:hover/, file);
    const ungated = html.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n    \}/g, '');
    assert.doesNotMatch(ungated, /\.(?:proof-pill|home-agent-tile|home-sponsor-card[\w-]*):hover/, file);
    const reduced = [...html.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n    \}/g)].map(match => match[1]).join('\n');
    assert.match(reduced, /\.proof-pill:active[\s\S]*?transform: none/, file);
  }
  const style = read('site/style.css');
  assert.match(style, /--ease-out: cubic-bezier\(0\.23, 1, 0\.32, 1\)/);
  assert.match(style, /--motion-press: 160ms/);
  assert.match(style, /--motion-enter: (?:[12]\d\d|300)ms/);
});

test('the primary call to action stays before the new blocks and sponsor logos reserve space', () => {
  const cta = homepage.indexOf('id="mastheadStart"');
  assert.ok(cta > homepage.indexOf('class="home-proof'));
  assert.ok(cta < homepage.indexOf('class="masthead-install-caption home-agents'));
  assert.ok(cta < homepage.indexOf('class="home-sponsors container"'));
  assert.match(homepage, /<h1 class="manual-title">AI Engineering<br>from Scratch<\/h1>/);
  assert.match(homepage, /<title>AI Engineering from Scratch \| Free AI Engineering Course<\/title>/);
  assert.match(homepage, /\.home-sponsor-logo\s*\{[^}]*height: 40px;/);
  for (const [, tag] of between(homepage, MARKERS.sponsors).matchAll(/(<img\b[^>]*>)/g)) {
    assert.match(tag, /\bwidth="\d+"/, tag);
    assert.match(tag, /\balt=""/, tag);
  }
});

test('tier cards never claim a capped tier is open', () => {
  const tiers = logoTiers(parseTiers(sponsorsMarkdown));
  assert.deepEqual(tiers.filter(isCapped).map(tier => tier.name), ['Diamond / Title Partner', 'Platinum']);
  const block = between(homepage, MARKERS.sponsors);
  const cards = [...block.matchAll(/<li class="home-sponsor-cell">([\s\S]*?)<\/li>/g)].map(match => match[1]);
  for (const tier of tiers) {
    const card = cards.find(text => text.includes(`>${tier.name}<`));
    assert.ok(card, tier.name);
    if (isCapped(tier)) {
      assert.doesNotMatch(card, /your logo here|open|available|vacant/i, tier.name);
      assert.match(card, /home-sponsor-card--tier" href="sponsors\.html#tier-ladder"/, tier.name);
    } else {
      assert.match(card, /Your logo here/, tier.name);
    }
  }
  assert.doesNotMatch(block, /Open slots/);
  const fake = '## Tier ladder\n\n| Tier | $/mo | Min term | What you get |\n|---|---|---|---|\n| **Solo** | $9 | 12 months, max 1 partner | Hero logo above the fold |\n';
  assert.doesNotMatch(renderHomeSponsors(fake), /Your logo here/);
});
