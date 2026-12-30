const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const vm = require('node:vm');
const zlib = require('node:zlib');
const path = require('node:path');
const test = require('node:test');
const credits = require('./build-credits');
const config = require('../vercel.json');
const { parity } = require('../scripts/markdown-parity');
const ogCards = require('../lib/og-cards');
const { agentFrontMatter } = require('../lib/agent-search');
const { longDate } = require('./build-hubs');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const TODAY = '2026-12-07';
const NOW = new Date().toISOString().slice(0, 10);
const THIRD_PARTY_DIRECTORIES = /startupcredits\.fyi|startupcreds\.com|founden\.ai/i;

function data() {
  return credits.loadCredits();
}

function program(overrides = {}) {
  return {
    slug: 'acme-credits',
    name: 'Acme Credits',
    provider: 'Acme',
    category: 'cloud',
    audience: ['startups'],
    offer: 'Up to $1,000 in credits.',
    summary: 'Up to $1,000 in credits',
    max_usd: 1000,
    access: 'direct',
    eligibility: ['Founded in the last 5 years'],
    apply: 'Fill in the form on the page.',
    deadline: null,
    status: 'open',
    url: 'https://acme.example/startups',
    checked_on: TODAY,
    logo: null,
    ...overrides,
  };
}

function fixture(programs) {
  return { programs };
}

function emptyLogoDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'credits-logos-'));
}

function problemsFor(entry, options = {}) {
  return credits.validateCredits(fixture([entry]), { today: TODAY, logoDir: emptyLogoDir(), ...options });
}

function built() {
  return credits.buildCredits({ data: data(), version: false, today: NOW });
}

function newestCheck() {
  return data().programs.map(entry => entry.checked_on).sort().pop();
}

function expectedChecked() {
  const dates = data().programs.map(entry => entry.checked_on).sort();
  return dates[0] === dates[dates.length - 1] ? `Last checked ${longDate(dates[0])}` : `Checked between ${longDate(dates[0])} and ${longDate(dates[dates.length - 1])}`;
}

function buildFixture(programs) {
  return credits.buildCredits({ data: fixture(programs), version: false, today: TODAY, logoDir: emptyLogoDir() });
}

function jsonLd(html) {
  const blocks = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), match => JSON.parse(match[1]));
  assert.equal(blocks.length, 1);
  return blocks[0]['@graph'];
}

test('the checked-in programs pass validation today', () => {
  assert.deepEqual(credits.validateCredits(data()), []);
});

test('every production listing uses a real local logo', () => {
  for (const entry of data().programs) {
    assert.ok(entry.logo, entry.slug);
    assert.ok(fs.statSync(path.join(credits.LOGO_DIR, entry.logo.file)).size <= 20 * 1024, entry.slug);
  }
});

test('every program records its source page, check date, category and audience', () => {
  const ids = credits.CATEGORIES.map(category => category.id);
  const audiences = credits.AUDIENCES.map(audience => audience.id);
  for (const entry of data().programs) {
    assert.ok(ids.includes(entry.category), entry.slug);
    assert.ok(entry.audience.every(item => audiences.includes(item)), entry.slug);
    assert.match(entry.url, /^https:\/\/[^?#]+$/, entry.slug);
    assert.match(entry.checked_on, /^\d{4}-\d{2}-\d{2}$/, entry.slug);
    if (entry.logo) assert.match(entry.logo.source, /^https:\/\//, entry.slug);
  }
});

test('validation rejects missing fields, unknown fields and fields outside the fixed sets', () => {
  const missing = program();
  delete missing.offer;
  assert.match(problemsFor(missing).join('\n'), /needs "offer"/);
  assert.match(problemsFor(program({ extra: 1 })).join('\n'), /unknown field "extra"/);
  assert.match(problemsFor(program({ category: 'hardware' })).join('\n'), /category must be one of/);
  assert.match(problemsFor(program({ audience: ['students'] })).join('\n'), /audience "students" must be one of/);
  assert.match(problemsFor(program({ audience: [] })).join('\n'), /at least one audience/);
  assert.match(problemsFor(program({ status: 'maybe' })).join('\n'), /status must be one of/);
  assert.match(problemsFor(program({ eligibility: [] })).join('\n'), /at least one rule/);
  assert.match(problemsFor(program({ deadline: 'Dec 8' })).join('\n'), /deadline must be null or a YYYY-MM-DD date/);
  assert.match(problemsFor(program({ deadline: '2026-02-30' })).join('\n'), /deadline must be null/);
  assert.deepEqual(problemsFor(program()), []);
});

test('validation rejects plain http, affiliate parameters, query strings and fragments', () => {
  assert.match(problemsFor(program({ url: 'http://acme.example/startups' })).join('\n'), /public https:\/\/ address/);
  assert.match(problemsFor(program({ url: 'https://acme.example/startups?ref=aifree.dev' })).join('\n'), /tracking or affiliate parameter "ref"/);
  assert.match(problemsFor(program({ url: 'https://acme.example/startups?utm_source=x' })).join('\n'), /"utm_source"/);
  assert.match(problemsFor(program({ url: 'https://acme.example/startups?page=1' })).join('\n'), /must not carry a query string/);
  assert.match(problemsFor(program({ url: 'https://acme.example/startups#apply' })).join('\n'), /must not carry a fragment/);
  assert.match(problemsFor(program({ logo: { file: 'acme.svg', source: 'https://acme.example/logo.svg?via=me' } })).join('\n'), /"via"/);
});

test('validation rejects a check date in the future and duplicate programs', () => {
  assert.match(problemsFor(program({ checked_on: '2026-12-08' })).join('\n'), /is in the future/);
  assert.match(problemsFor(program({ checked_on: '7 Dec 2026' })).join('\n'), /checked_on must be a YYYY-MM-DD date/);
  const twice = credits.validateCredits(fixture([program(), program()]), { today: TODAY, logoDir: emptyLogoDir() });
  assert.match(twice.join('\n'), /slug "acme-credits" is listed twice/);
  assert.match(twice.join('\n'), /is listed twice/);
});

test('logos must exist, stay small and safe, and be used by a program', () => {
  const dir = emptyLogoDir();
  assert.match(problemsFor(program({ logo: { file: 'acme.svg', source: 'https://acme.example/logo.svg' } }), { logoDir: dir }).join('\n'), /is missing/);
  fs.writeFileSync(path.join(dir, 'acme.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.match(problemsFor(program({ logo: { file: 'acme.svg', source: 'https://acme.example/logo.svg' } }), { logoDir: dir }).join('\n'), /<script>/);
  fs.writeFileSync(path.join(dir, 'acme.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1v1z"/></svg>');
  assert.deepEqual(problemsFor(program({ logo: { file: 'acme.svg', source: 'https://acme.example/logo.svg' } }), { logoDir: dir }), []);
  fs.writeFileSync(path.join(dir, 'orphan.png'), 'x');
  assert.match(problemsFor(program({ logo: { file: 'acme.svg', source: 'https://acme.example/logo.svg' } }), { logoDir: dir }).join('\n'), /orphan\.png: no program uses this logo/);
  for (const file of fs.readdirSync(credits.LOGO_DIR)) {
    const size = fs.statSync(path.join(credits.LOGO_DIR, file)).size;
    if (file.endsWith('.png')) assert.ok(size <= 20 * 1024, `${file} is ${size} bytes`);
  }
});

test('a passed deadline or a closed status moves a program to the closed list', () => {
  assert.equal(credits.effectiveStatus(program({ deadline: '2026-12-08' }), TODAY).closed, false);
  assert.match(credits.effectiveStatus(program({ deadline: '2026-12-08' }), TODAY).label, /Open until 8 December 2026/);
  assert.equal(credits.effectiveStatus(program({ deadline: '2026-12-08' }), '2026-12-09').label, 'Deadline passed');
  assert.equal(credits.effectiveStatus(program({ status: 'closed' }), TODAY).label, 'Closed');
  assert.equal(credits.effectiveStatus(program({ status: 'unclear' }), TODAY).label, 'Status not confirmed');
  const later = buildFixture([program(), program({ slug: 'old', name: 'Old Credits', url: 'https://old.example/', deadline: '2026-11-01' })]);
  const html = later.files.get(credits.HTML_FILE);
  assert.ok(html.indexOf('id="program-old"') > html.indexOf('id="program-acme-credits"'));
  assert.match(html, /<tbody class="cr-item" id="program-old"[^>]*data-closed[\s\S]*?<span class="cr-access-closed">Deadline passed<\/span>/);
  assert.match(later.files.get(credits.MARKDOWN_FILE), /\| \*\*Acme\*\* Old Credits \| Up to \$1,000 in credits \| Deadline passed \| \$1K \|/);
});

test('the page lists every program in HTML that works without JavaScript', () => {
  const html = built().files.get(credits.HTML_FILE);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}/free-credits">`));
  for (const entry of data().programs) {
    assert.ok(html.includes(`id="program-${entry.slug}"`), entry.slug);
    assert.ok(html.includes(`href="${entry.url}" target="_blank" rel="noopener">Apply on `), entry.slug);
  }
  assert.match(html, /<div class="cr-tools" id="creditsTools" role="search" aria-label="Filter programs" hidden>/);
  for (const id of ['creditsSearch', 'creditsSort']) assert.match(html, new RegExp(`<label (?:class="[^"]+" )?for="${id}"`), id);
  assert.match(html, /<table class="cr-table" id="creditsTable"><caption[^>]*>[^<]+<\/caption><thead><tr><th scope="col">Company<\/th><th scope="col">Offer<\/th><th scope="col">Access<\/th><th scope="col" class="cr-num">Up to<\/th><\/tr><\/thead>/);
  assert.equal((html.match(/<tbody class="cr-item"/g) || []).length, data().programs.length);
  for (const entry of data().programs) assert.ok(html.includes(`<tr class="cr-detail" id="detail-${entry.slug}">`), entry.slug);
  assert.ok(html.includes(`· ${expectedChecked()}</p>`));
  assert.ok(html.includes("Terms change often. Confirm the amount and the rules on the provider's page before you apply."));
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), match => match[1]);
  assert.deepEqual(ids.filter((id, index) => ids.indexOf(id) !== index), []);
});

test('every external link opens with rel="noopener" and carries no tracking parameters', () => {
  const html = built().files.get(credits.HTML_FILE);
  const external = Array.from(html.matchAll(/<a\b[^>]*href="(https?:[^"]+)"[^>]*>/g));
  assert.ok(external.length > data().programs.length);
  for (const [tag, href] of external) {
    assert.match(tag, /rel="noopener"/, href);
    const url = new URL(href.replace(/&amp;/g, '&'));
    for (const key of url.searchParams.keys()) assert.doesNotMatch(key, /^(ref|via|aff|affiliate|utm_\w+)$/i, href);
  }
  for (const [, src] of html.matchAll(/<img\b[^>]*src="([^"]+)"/g)) {
    assert.match(src, /^\/logos\/credits\/[a-z0-9-]+\.(svg|png)$/);
    assert.ok(fs.existsSync(path.join(__dirname, src)), src);
  }
});

test('providers without a logo get a monogram, not an image', () => {
  const html = buildFixture([program({ provider: 'Acme Cloud' })]).files.get(credits.HTML_FILE);
  assert.match(html, /<span class="cr-logo cr-mono" aria-hidden="true">AC<\/span>/);
  assert.doesNotMatch(html, /<img class="cr-logo"/);
});

test('JSON-LD lists every program in an ItemList with a breadcrumb', () => {
  const graph = jsonLd(built().files.get(credits.HTML_FILE));
  const page = graph.find(node => node['@type'] === 'CollectionPage');
  assert.equal(page.url, `${ORIGIN}/free-credits`);
  assert.equal(page.mainEntity['@type'], 'ItemList');
  assert.equal(page.mainEntity.itemListElement.length, data().programs.length);
  assert.deepEqual(page.mainEntity.itemListElement.map(item => item.position), data().programs.map((_, index) => index + 1));
  assert.ok(graph.some(node => node['@type'] === 'BreadcrumbList'));
});

test('the Markdown page carries the text of the HTML page', () => {
  const page = built();
  const markdown = page.files.get(credits.MARKDOWN_FILE);
  assert.ok(markdown.startsWith(`${agentFrontMatter()}# Free credits for builders\n\nCanonical page: ${ORIGIN}/free-credits\n`));
  for (const entry of data().programs) assert.ok(markdown.includes(`[Apply on ${entry.provider}](${entry.url})`), entry.slug);
  const result = parity(page.files.get(credits.HTML_FILE), markdown, { math: false });
  assert.ok(result.share <= 0.05, `Markdown leaves out ${result.missing.length} of ${result.segments} text blocks, such as "${result.missing[0]}"`);
});

test('two builds of the same data give the same bytes', () => {
  assert.deepEqual(Array.from(built().files), Array.from(built().files));
});

test('the page gets its own sitemap with its last check date', () => {
  const { writeHubSitemaps } = require('./build.js');
  const dir = emptyLogoDir();
  const page = built().page;
  assert.deepEqual(writeHubSitemaps({ credits: page }, dir), ['sitemap-credits.xml']);
  const xml = fs.readFileSync(path.join(dir, 'sitemap-credits.xml'), 'utf8');
  assert.match(xml, new RegExp(`<loc>${ORIGIN}/free-credits</loc>`));
  assert.ok(xml.includes(`<lastmod>${page.lastmod}</lastmod>`));
  assert.ok(page.lastmod >= newestCheck());
});

test('/free-credits serves the HTML page, and Markdown by Accept header or .md', () => {
  const rewrites = config.rewrites;
  assert.ok(rewrites.some(rule => rule.source === '/free-credits' && !rule.has && rule.destination === '/hubs/index/free-credits.html'));
  assert.ok(rewrites.some(rule => rule.source === '/free-credits' && rule.has && rule.destination === '/agent-pages/free-credits/index.md'));
  const md = rewrites.find(rule => rule.destination === '/agent-pages/:index/index.md');
  assert.match('/free-credits.md', new RegExp(`^${md.source.replace(':index', '').replace('.md', '\\.md')}$`));
  assert.ok(config.redirects.some(rule => /free-credits/.test(rule.source) && rule.source.startsWith('/hubs/index/')));
});

test('the page names no other credit directory anywhere', () => {
  const page = built();
  assert.doesNotMatch(page.files.get(credits.HTML_FILE), THIRD_PARTY_DIRECTORIES);
  assert.doesNotMatch(page.files.get(credits.MARKDOWN_FILE), THIRD_PARTY_DIRECTORIES);
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', 'credits', 'programs.json'), 'utf8'), THIRD_PARTY_DIRECTORIES);
  assert.doesNotMatch(page.files.get(credits.HTML_FILE), /Other directories|other-directories/);
  assert.deepEqual(Object.keys(data()), ['programs']);
  assert.match(credits.validateCredits({ programs: data().programs, directories: [] }).join('\n'), /unknown field "directories"/);
});

test('each program row holds its notes and how to apply, which the search reads from the row text', () => {
  const html = buildFixture([program({ notes: 'Workers AI is not covered.', apply: 'Use the partner portal.' })]).files.get(credits.HTML_FILE);
  const row = /<tbody class="cr-item" id="program-acme-credits"[\s\S]*?<\/tbody>/.exec(html)[0];
  assert.match(row, /Workers AI is not covered\./);
  assert.match(row, /Use the partner portal\./);
  assert.doesNotMatch(html, /data-search=/);
  assert.match(fs.readFileSync(path.join(__dirname, 'credits.js'), 'utf8'), /node\.textContent/);
});

test('the page shares its own social card', () => {
  const html = built().files.get(credits.HTML_FILE);
  assert.ok(html.includes(`<meta property="og:image" content="${ORIGIN}/og/page/free-credits.png">`));
  assert.ok(html.includes(`<meta name="twitter:image" content="${ORIGIN}/og/page/free-credits.png">`));
  assert.equal(ogCards.PAGES['free-credits'][3], '/free-credits');
});

test('validation checks the summary, the stated USD maximum and the access route', () => {
  assert.match(problemsFor(program({ summary: 'x'.repeat(121) })).join('\n'), /summary must be 120 characters or fewer/);
  assert.match(problemsFor(program({ max_usd: '1000' })).join('\n'), /max_usd must be null or a positive whole number/);
  assert.match(problemsFor(program({ max_usd: 0 })).join('\n'), /max_usd must be null/);
  assert.match(problemsFor(program({ max_usd: 99.5 })).join('\n'), /max_usd must be null/);
  assert.match(problemsFor(program({ access: 'vc' })).join('\n'), /access must be one of: direct, investor, invite/);
  assert.deepEqual(problemsFor(program({ max_usd: null, access: 'invite' })), []);
  for (const entry of data().programs) {
    assert.ok(entry.summary.length <= 120, entry.slug);
    assert.ok(Object.keys(credits.ACCESS).includes(entry.access), entry.slug);
  }
});

test('rows are sorted by stated value, then name, with closed programs last', () => {
  const page = buildFixture([
    program({ slug: 'small', name: 'Small', url: 'https://small.example/', max_usd: 500 }),
    program({ slug: 'none', name: 'Aaa None', url: 'https://none.example/', max_usd: null }),
    program({ slug: 'big', name: 'Big', url: 'https://big.example/', max_usd: 350000, access: 'investor' }),
    program({ slug: 'gone', name: 'Gone', url: 'https://gone.example/', max_usd: 900000, status: 'closed' }),
  ]);
  const html = page.files.get(credits.HTML_FILE);
  const order = Array.from(html.matchAll(/<tbody class="cr-item" id="program-([a-z-]+)"/g), match => match[1]);
  assert.deepEqual(order, ['big', 'small', 'none', 'gone']);
  assert.match(html, /<td class="cr-num">\$350K<\/td>/);
  assert.match(html, /<td class="cr-num cr-none">Not stated<\/td>/);
  assert.match(html, /<span class="cr-access-investor">Needs an investor<\/span>/);
  assert.match(html, /<span class="cr-access-direct">Apply directly<\/span>/);
  assert.match(html, /<p class="cr-total">\$350\.5K<\/p><p class="cr-caption">in free credits across 4 programs<\/p>/);
  assert.match(html, /<li><strong>4<\/strong> programs<\/li><li><strong>2<\/strong> apply directly<\/li><li>top offer <strong>\$350K<\/strong><\/li>/);
  assert.deepEqual(jsonLd(html).find(node => node['@type'] === 'CollectionPage').mainEntity.itemListElement.map(item => item.url), ['https://big.example/', 'https://small.example/', 'https://none.example/', 'https://gone.example/']);
});

test('amounts are written short', () => {
  assert.equal(credits.money(350000), '$350K');
  assert.equal(credits.money(7500), '$7.5K');
  assert.equal(credits.money(2247700), '$2.2M');
  assert.equal(credits.money(200), '$200');
});

test('the controls offer search, an investor toggle, category chips with counts and a sort', () => {
  const html = built().files.get(credits.HTML_FILE);
  assert.match(html, /<input id="creditsSearch" type="search"[^>]*><kbd aria-hidden="true">\/<\/kbd>/);
  assert.match(html, /<button type="button" class="cr-chip cr-direct" id="creditsDirect" aria-pressed="false">No investor needed<\/button>/);
  assert.ok(html.includes(`<button type="button" class="cr-chip" data-category="" aria-pressed="true">All <span class="cr-chip-count">${data().programs.length}</span></button>`));
  for (const category of credits.CATEGORIES) {
    const total = data().programs.filter(entry => entry.category === category.id || (category.id === 'oss' && entry.audience.includes('open-source'))).length;
    if (total) assert.ok(html.includes(`data-category="${category.id}" aria-pressed="false">${category.short} <span class="cr-chip-count">${total}</span>`), category.id);
  }
  assert.doesNotMatch(html, /<select id="creditsCategory"|<select id="creditsAudience"/);
});

test('the Markdown page is a compact table followed by the details', () => {
  const markdown = built().files.get(credits.MARKDOWN_FILE);
  assert.ok(markdown.includes('| Company | Offer | Access | Up to |\n| --- | --- | --- | --- |\n'));
  for (const entry of data().programs) assert.ok(markdown.includes(`### ${entry.provider}: ${entry.name}`), entry.slug);
  assert.ok(markdown.indexOf('## Details') > markdown.indexOf('| --- |'));
});

test('the checked wording covers listings checked on different days', () => {
  const page = buildFixture([program(), program({ slug: 'later', name: 'Later', url: 'https://later.example/', checked_on: '2026-12-05' })]);
  assert.match(page.files.get(credits.HTML_FILE), /· Checked between 5 December 2026 and 7 December 2026<\/p>/);
});

test('unconfirmed programs are labelled in the table and left out of the total', () => {
  const page = buildFixture([program({ max_usd: 1000 }), program({ slug: 'maybe', name: 'Maybe', url: 'https://maybe.example/', max_usd: 900000, status: 'unclear' })]);
  const html = page.files.get(credits.HTML_FILE);
  assert.match(html, /<tbody class="cr-item" id="program-maybe"[\s\S]*?<td class="cr-access"><span class="cr-access-direct">Apply directly<\/span> <span class="cr-unconfirmed">Status not confirmed<\/span><\/td>/);
  assert.match(html, /<p class="cr-total">\$1K<\/p>/);
  assert.match(page.files.get(credits.MARKDOWN_FILE), /\| \*\*Acme\*\* Maybe \| Up to \$1,000 in credits \| Apply directly \(status not confirmed\) \| \$900K \|/);
});

test('details stay visible until the script that opens them has run', () => {
  const html = built().files.get(credits.HTML_FILE);
  assert.doesNotMatch(html, /classList\.add\('cr-js'\)/);
  const script = fs.readFileSync(path.join(__dirname, 'credits.js'), 'utf8');
  assert.ok(script.indexOf("classList.add('cr-js')") > script.indexOf("button.addEventListener('click'"));
});

test('program deep links open on load and after hash changes, including filtered rows', () => {
  function element(attributes = {}) {
    return {
      value: '',
      hidden: false,
      listeners: {},
      getAttribute: name => attributes[name] ?? null,
      hasAttribute: name => name in attributes,
      setAttribute: (name, value) => { attributes[name] = value; },
      addEventListener(name, fn) { this.listeners[name] = fn; },
      classList: { add() {}, contains: name => name === 'cr-item', toggle() {} },
    };
  }
  const all = element({ 'data-category': '' });
  const oss = element({ 'data-category': 'oss' });
  const tools = { ...element(), querySelectorAll: () => [all, oss] };
  const row = element({ 'data-name': 'Acme', 'data-category': 'cloud', 'data-access': 'direct' });
  const button = element({ 'aria-expanded': 'false', 'aria-controls': 'detail-acme' });
  row.querySelector = selector => selector === '.cr-toggle' ? button : row;
  row.textContent = 'Acme';
  let scrolls = 0;
  row.scrollIntoView = () => { scrolls += 1; };
  const table = { querySelectorAll: () => [row] };
  const location = { hash: '#program-acme' };
  const window = element();
  const nodes = {
    creditsTools: tools, creditsTable: table, creditsSearch: element(),
    creditsDirect: element(), creditsSort: { ...element(), value: 'value' },
    creditsCount: element(), creditsEmpty: element(), 'program-acme': row, 'detail-acme': element(),
  };
  const document = { ...element(), documentElement: element(), getElementById: id => nodes[id] };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'credits.js'), 'utf8'), { document, location, window });
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(scrolls, 1);
  oss.listeners.click();
  assert.equal(row.hidden, true);
  location.hash = '#program-missing';
  window.listeners.hashchange();
  assert.equal(row.hidden, true);
  assert.equal(scrolls, 1);
  location.hash = '#program-acme';
  window.listeners.hashchange();
  assert.equal(row.hidden, false);
  assert.equal(all.getAttribute('aria-pressed'), 'true');
  assert.equal(scrolls, 2);
});

test('search also matches the full category name', () => {
  const html = buildFixture([program()]).files.get(credits.HTML_FILE);
  assert.match(html, /data-category="cloud" data-category-name="Cloud and infrastructure"/);
  assert.match(fs.readFileSync(path.join(__dirname, 'credits.js'), 'utf8'), /getAttribute\('data-category-name'\)/);
});

test('the reduced-motion override comes after every transition it cancels', () => {
  const css = fs.readFileSync(path.join(__dirname, 'credits.css'), 'utf8');
  const reduced = css.lastIndexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(reduced > css.lastIndexOf('transition: transform'));
  assert.doesNotMatch(css, /transition:\s*all/);
});

test('the directory lists claimable programs in six fixed categories', () => {
  assert.deepEqual(credits.CATEGORIES.map(category => category.id), ['ai-tools', 'cloud', 'other-perks', 'ambassador', 'partner', 'oss']);
  assert.ok(!data().programs.some(entry => entry.slug === 'cofound-solo'));
  assert.match(problemsFor(program({ category: 'investment' })).join('\n'), /category must be one of: ai-tools, cloud, other-perks, ambassador, partner, oss/);
});

test('claimable program chips count matching listings and hide empty categories', () => {
  const page = buildFixture([
    program({ category: 'ambassador', audience: ['ambassadors'] }),
    program({ slug: 'oss', url: 'https://oss.example/', category: 'oss', audience: ['open-source'] }),
    program({ slug: 'oss-tool', url: 'https://oss-tool.example/', category: 'ai-tools', audience: ['open-source'] }),
  ]);
  const html = page.files.get(credits.HTML_FILE);
  assert.match(html, /data-category="ambassador" aria-pressed="false">Ambassador <span class="cr-chip-count">1<\/span>/);
  assert.match(html, /data-category="oss" aria-pressed="false">OSS <span class="cr-chip-count">2<\/span>/);
  assert.match(html, /id="program-oss-tool"[^>]+data-audience="open-source"/);
  assert.doesNotMatch(html, /data-category="partner"/);
});

test('the sort control matches the other controls and names its value', () => {
  const html = built().files.get(credits.HTML_FILE);
  assert.match(html, /<div class="cr-sort"><label class="sr-only cr-sr" for="creditsSort">Sort programs<\/label><select id="creditsSort"><option value="value">Sort: Value<\/option>/);
  const css = fs.readFileSync(path.join(__dirname, 'credits.css'), 'utf8');
  const rule = /\.cr-sort select \{([^}]*)\}/.exec(css)[1];
  assert.match(rule, /appearance: none;/);
  assert.match(rule, /height: var\(--cr-control\);/);
  assert.ok(Number(/padding: 0 (\d+)px 0 \d+px;/.exec(rule)[1]) >= 28);
  assert.match(rule, /transition: transform 160ms var\(--cr-ease\);/);
  assert.match(css, /\.cr-sort select:active \{\s*transform: scale\(0\.97\);/);
  assert.match(css, /\.cr-sort select:focus-visible/);
  assert.match(css, /\[data-theme="dark"\] \.cr-page \{[^}]*color-scheme: dark;/);
  assert.match(/@media \(prefers-reduced-motion: reduce\) \{[\s\S]*$/.exec(css)[0], /\.cr-sort select,/);
});

test('the header states the computed total honestly and links to suggest a program', () => {
  const page = built();
  const html = page.files.get(credits.HTML_FILE);
  const confirmed = page.view.open.filter(entry => entry.status !== 'unclear');
  const total = confirmed.reduce((sum, entry) => sum + (entry.max_usd || 0), 0);
  assert.ok(html.includes(`<p class="cr-total">${credits.money(total)}</p><p class="cr-caption">in free credits across ${data().programs.length} programs</p>`));
  const counted = confirmed.filter(entry => entry.max_usd).length;
  assert.ok(html.includes(`<p class="cr-basis">The sum of the stated maximums of the ${counted} confirmed programs that name an amount, free plan time included at the provider&#39;s own value, not an amount any one company gets · `));
  const suggest = 'https://github.com/rohitg00/ai-engineering-from-scratch/issues/new?template=free-credits.yml&title=Free+credits%3A+';
  const suggestHtml = suggest.replace('&', '&amp;');
  assert.ok(html.includes(`<a class="cr-suggest" href="${suggestHtml}" target="_blank" rel="noopener">Suggest a program`));
  assert.ok(html.includes(`<a href="${suggestHtml}" target="_blank" rel="noopener">Suggest a program on GitHub</a>`));
  assert.ok(html.indexOf('class="cr-suggest"') < html.indexOf('id="creditsTools"'));
  const markdown = page.files.get(credits.MARKDOWN_FILE);
  assert.ok(markdown.includes(`**${credits.money(total)}** in free credits across ${data().programs.length} programs. The sum of the stated maximums of the ${counted} confirmed programs that name an amount, free plan time included at the provider's own value, not an amount any one company gets`));
  assert.ok(markdown.indexOf(`[Suggest a program on GitHub](${suggest})`) < markdown.indexOf('| Company |'));
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, 'credits.js'), 'utf8'), /requestAnimationFrame|countUp|setInterval/);
});

test('a pure discount offer carries no dollar maximum', () => {
  const discounts = data().programs.filter(entry => /^\d+% off\b/.test(entry.summary));
  assert.ok(discounts.length > 0);
  for (const entry of discounts) assert.equal(entry.max_usd, null, entry.slug);
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, body) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type), body])));
  return Buffer.concat([length, Buffer.from(type), body, crc]);
}

function pngBytes(data) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(48, 0);
  header.writeUInt32BE(48, 4);
  header[8] = 8;
  header[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', header), pngChunk('IDAT', data), pngChunk('IEND', Buffer.alloc(0))]);
}

test('the PNG fixture checksum needs no zlib.crc32, which Node 20 before 20.15 lacks', () => {
  assert.equal(crc32(Buffer.from('IEND')), 0xae426082);
  assert.doesNotMatch(fs.readFileSync(__filename, 'utf8').replace(/test\('the PNG fixture[\s\S]*?\n\}\);/, ''), /zlib\.crc32\(/);
});

test('a PNG logo whose image data does not decode is rejected', () => {
  const dir = emptyLogoDir();
  const logo = { file: 'acme.png', source: 'https://acme.example/logo.png' };
  fs.writeFileSync(path.join(dir, 'acme.png'), pngBytes(zlib.deflateSync(Buffer.alloc(48 * 49))));
  assert.deepEqual(problemsFor(program({ logo }), { logoDir: dir }), []);
  fs.writeFileSync(path.join(dir, 'acme.png'), pngBytes(Buffer.from('not deflate data at all')));
  assert.match(problemsFor(program({ logo }), { logoDir: dir }).join('\n'), /image data is damaged/);
});

test('Markdown rows stay on one line and apply links stay valid link destinations', () => {
  const page = buildFixture([program({ summary: 'Credits for inference\nApproval required', url: 'https://acme.example/start(ups)' })]);
  const markdown = page.files.get(credits.MARKDOWN_FILE);
  assert.match(markdown, /\| Credits for inference Approval required \| Apply directly \| \$1K \|/);
  assert.ok(markdown.includes('- [Apply on Acme](https://acme.example/start%28ups%29)'));
});

test('the page modification date follows a deadline that has passed, not only the check date', () => {
  const entries = [program(), program({ slug: 'late', name: 'Late', url: 'https://late.example/', deadline: '2026-12-08', checked_on: '2026-12-01' })];
  const before = credits.buildCredits({ data: fixture(entries), version: false, today: '2026-12-08', logoDir: emptyLogoDir() });
  const after = credits.buildCredits({ data: fixture(entries), version: false, today: '2026-12-09', logoDir: emptyLogoDir() });
  assert.equal(before.page.lastmod, TODAY);
  assert.equal(after.page.lastmod, '2026-12-09');
  assert.equal(jsonLd(after.files.get(credits.HTML_FILE)).find(node => node['@type'] === 'CollectionPage').dateModified, '2026-12-09');
  assert.match(after.files.get(credits.MARKDOWN_FILE), new RegExp(`Last checked: ${TODAY}`));
});

test('the browser sort compares names the way the build does, and access labels can wrap', () => {
  assert.match(fs.readFileSync(path.join(__dirname, 'credits.js'), 'utf8'), /localeCompare\(b\.name, 'en', \{ sensitivity: 'base' \}\) \|\| a\.index - b\.index/);
  const css = fs.readFileSync(path.join(__dirname, 'credits.css'), 'utf8');
  assert.doesNotMatch(css.match(/\.cr-access \{[^}]*\}/)[0], /nowrap/);
});

test('the menu pill carries the computed total', () => {
  const header = fs.readFileSync(path.join(__dirname, 'header.js'), 'utf8');
  assert.ok(header.includes(`var FREE_CREDITS_TOTAL = '${credits.money(built().view.total)}';`));
});

test('the build rewrites the menu total from the data', () => {
  const dir = emptyLogoDir();
  fs.writeFileSync(path.join(dir, 'header.js'), "var FREE_CREDITS_TOTAL = '$1';");
  const view = buildFixture([program({ max_usd: 2500 }), program({ slug: 'two', name: 'Two', url: 'https://two.example/', max_usd: 1000 })]).view;
  assert.equal(credits.syncMenuTotal(view, dir), '$3.5K');
  assert.equal(fs.readFileSync(path.join(dir, 'header.js'), 'utf8'), "var FREE_CREDITS_TOTAL = '$3.5K';");
});

function parseYaml(text) {
  const lines = text.split('\n').map(line => line.replace(/\s+$/, '')).filter(line => line && !/^\s*#/.test(line));
  let at = 0;
  const indentOf = line => line.match(/^ */)[0].length;
  const scalar = raw => {
    if (/^".*"$/.test(raw)) return JSON.parse(raw);
    if (/^\[.*\]$/.test(raw)) return JSON.parse(raw);
    if (raw === 'true' || raw === 'false') return raw === 'true';
    return raw;
  };
  function block(indent) {
    const text = [];
    while (at < lines.length && indentOf(lines[at]) >= indent) text.push(lines[at++].slice(indent));
    return text.join('\n') + '\n';
  }
  function node(indent) {
    if (lines[at].trimStart().startsWith('- ')) return list(indent);
    return map(indent);
  }
  function entry(target, rest, indent) {
    const match = /^([A-Za-z_][\w-]*):(?: (.*))?$/.exec(rest);
    assert.ok(match, `cannot parse "${rest}"`);
    const [, key, value] = match;
    if (value === '|') target[key] = block(indent + 2);
    else if (value !== undefined) target[key] = scalar(value);
    else target[key] = node(indentOf(lines[at]));
  }
  function map(indent) {
    const out = {};
    while (at < lines.length && indentOf(lines[at]) === indent && !lines[at].trimStart().startsWith('- ')) entry(out, lines[at++].trim(), indent);
    return out;
  }
  function list(indent) {
    const out = [];
    while (at < lines.length && indentOf(lines[at]) === indent && lines[at].trimStart().startsWith('- ')) {
      const first = lines[at++].slice(indent + 2);
      if (!/^[A-Za-z_][\w-]*:(?: |$)/.test(first)) {
        out.push(scalar(first));
        continue;
      }
      const item = {};
      entry(item, first, indent + 2);
      Object.assign(item, map(indent + 2));
      out.push(item);
    }
    return out;
  }
  const result = map(0);
  assert.equal(at, lines.length, `unparsed line: ${lines[at]}`);
  return result;
}

test('the suggest link opens an issue form whose fields match the listing data', () => {
  const form = parseYaml(fs.readFileSync(path.join(__dirname, '..', '.github', 'ISSUE_TEMPLATE', 'free-credits.yml'), 'utf8'));
  assert.equal(form.name, 'Free credits: suggest a program');
  assert.equal(form.title, 'Free credits: ');
  assert.equal(form.labels, undefined);
  const fields = Object.fromEntries(form.body.filter(item => item.id).map(item => [item.id, item]));
  const required = id => fields[id].validations && fields[id].validations.required === true;
  for (const id of ['name', 'provider', 'url', 'offer', 'eligibility', 'apply', 'access', 'category', 'checked_on']) assert.ok(required(id), id);
  assert.ok(!required('deadline'));
  assert.equal(fields.report, undefined);
  assert.equal(fields.url.attributes.label, 'Official program URL');
  assert.match(fields.url.attributes.description, /No referral, affiliate or tracking parameters/);
  assert.deepEqual(fields.access.attributes.options, Object.values(credits.ACCESS));
  assert.deepEqual(fields.category.attributes.options, credits.CATEGORIES.map(category => category.name));
  assert.equal(fields.checks.type, 'checkboxes');
  assert.deepEqual(fields.checks.attributes.options.map(option => option.required), [true, true, true]);
  assert.deepEqual(fields.checks.attributes.options.map(option => option.label), ["The offer is on the provider's own page.", 'This is not a discount on a paid plan.', 'The URL is not a referral or affiliate link.']);
  assert.match(form.body[0].attributes.value, /issues\/new\?template=free-credits-report\.yml&title=Free\+credits\+fix%3A\+/);
});

test('a separate report form lets readers correct a listing without the new-program checks', () => {
  const form = parseYaml(fs.readFileSync(path.join(__dirname, '..', '.github', 'ISSUE_TEMPLATE', 'free-credits-report.yml'), 'utf8'));
  assert.equal(form.name, 'Free credits: report a listing problem');
  assert.equal(form.title, 'Free credits fix: ');
  assert.equal(form.labels, undefined);
  const fields = Object.fromEntries(form.body.filter(item => item.id).map(item => [item.id, item]));
  assert.deepEqual(Object.keys(fields), ['listing', 'problem', 'change', 'source', 'checked_on']);
  for (const id of ['listing', 'problem', 'change', 'source']) assert.equal(fields[id].validations.required, true, id);
  assert.equal(fields.checked_on.validations.required, false);
  assert.ok(fields.problem.attributes.options.includes('The program has ended'));
  assert.ok(form.body.every(item => item.type !== 'checkboxes'));
  const page = built();
  const report = 'https://github.com/rohitg00/ai-engineering-from-scratch/issues/new?template=free-credits-report.yml&title=Free+credits+fix%3A+';
  const html = page.files.get(credits.HTML_FILE);
  assert.ok(html.includes(`<a class="cr-report" href="${report.replace('&', '&amp;')}" target="_blank" rel="noopener">Report a problem<span class="sr-only cr-sr"> on GitHub (opens in a new tab)</span></a>`));
  assert.ok(html.includes(`Spotted a wrong or outdated listing? <a href="${report.replace('&', '&amp;')}" target="_blank" rel="noopener">Report a problem on GitHub</a>.`));
  const markdown = page.files.get(credits.MARKDOWN_FILE);
  assert.equal(markdown.split(`[Report a problem on GitHub](${report})`).length, 3);
});

test('the build syncs the menu total before any page hashes header.js', () => {
  const source = fs.readFileSync(path.join(__dirname, 'build.js'), 'utf8');
  const body = source.slice(source.indexOf('function build() {'));
  const sync = body.indexOf('syncMenuTotal();');
  assert.ok(sync > 0);
  for (const writer of ['writeCompare(', 'writeHubs(', 'writeCheatsheets(', 'writeCredits(']) assert.ok(sync < body.indexOf(writer), writer);
  assert.equal((source.match(/syncMenuTotal\(/g) || []).length, 1);
});
