'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const tracker = require('./track_credits');

const TODAY = '2026-12-30';

function program(overrides = {}) {
  return {
    slug: 'acme-credits', name: 'Acme Credits', url: 'https://www.acme.example/startups/',
    deadline: null, checked_on: TODAY, ...overrides,
  };
}

test('parses HTTPS program links from Markdown lists and tables without tracking parameters', () => {
  const markdown = [
    '# Catalog',
    '- **[Compute Startup Program](https://www.compute.example/startups/?utm_source=list#apply)** — $200 in credits',
    '| [Docs OSS](<https://docs.example/community>) | A free program for open source |',
    '1. [Dev Champions](https://dev.example/champions "Program") - Developer advocates',
    '- [Relative link](/startup-credits)',
    '- [Insecure startup credits](http://unsafe.example/startups)',
    '- [General product](https://product.example/) - Release announcements',
    '- [Open-source editor](https://editor.example/) - The community edition is free.',
    '```md',
    '- [Fenced startup program](https://fenced.example/)',
    '```',
    '## Discontinued',
    '- [Old Startup Program](https://old.example/startup-program)',
  ].join('\n');
  const candidates = tracker.parseMarkdownCandidates(markdown, { name: 'Fixture' });
  assert.deepEqual(candidates, [
    { name: 'Compute Startup Program', slug: 'compute-startup-program', url: 'https://www.compute.example/startups/', summary: '$200 in credits', category: 'credits', source: 'Fixture' },
    { name: 'Docs OSS', slug: 'docs-oss', url: 'https://docs.example/community', summary: 'A free program for open source', category: 'oss', source: 'Fixture' },
    { name: 'Dev Champions', slug: 'dev-champions', url: 'https://dev.example/champions', summary: 'Developer advocates', category: 'ambassador', source: 'Fixture' },
  ]);
  assert.deepEqual(tracker.parseMarkdownCandidates(''), []);
});

test('requires entries to match the source category and skips withdrawn sections', () => {
  const candidates = tracker.parseMarkdownCandidates([
    '# Community programs',
    '## General links',
    '### Developer programs',
    '- [Misleading name](https://misleading.example/program)',
    '## Developer programs',
    '- [Community initiative](https://good.example/community) - An ambassador program for developers',
    '- [Startup Credits](https://other.example/startups)',
    '## Archived',
    '- [Archived Ambassador Program](https://old.example/community)',
  ].join('\n'), { category: 'ambassador' });
  assert.deepEqual(candidates.map(entry => [entry.name, entry.category]), [['Community initiative', 'ambassador']]);
});

test('parses labels with nested or escaped brackets but skips unbalanced labels', () => {
  const candidates = tracker.parseMarkdownCandidates([
    '- **[Startup Credits [INDIA ONLY [BETA]]](https://india.example/startups)** — $200 in credits',
    '| [Dev Champions \\[UK\\]](https://uk.example/champions) | Developer advocates |',
    '- [Broken Startup Credits [INDIA ONLY](https://broken.example/startups)',
  ].join('\n'));
  assert.deepEqual(candidates.map(({ name, slug, category }) => [name, slug, category]), [
    ['Startup Credits [INDIA ONLY [BETA]]', 'startup-credits-india-only-beta', 'credits'],
    ['Dev Champions [UK]', 'dev-champions-uk', 'ambassador'],
  ]);
  assert.equal(candidates[0].summary, '$200 in credits');
});

test('recognizes named programs and matches the source category despite other signals', () => {
  const oss = [
    '- [CodeRabbit for Open Source](https://coderabbit.example/apply) - Free code reviews',
    '- [Codex for Open Source](https://codex.example/apply) - API credits for developer champions',
    '- [Microsoft FOSS Fund](https://foss.example/apply) - Funding for open-source projects',
    '- [Upstash for Open Source](https://upstash.example/apply) - $1,000 monthly credit grant',
    '- [Startup Credits](https://startup.example/apply) - API credits',
  ].join('\n');
  const ambassadors = [
    '- [GitHub Stars](https://stars.example/apply) - Recognition and API credits',
    '- [CodeRabbit for Open Source](https://coderabbit.example/apply) - Free code reviews',
  ].join('\n');
  assert.deepEqual(tracker.parseMarkdownCandidates(oss, { category: 'oss' }).map(({ name, category }) => [name, category]), [
    ['CodeRabbit for Open Source', 'oss'],
    ['Codex for Open Source', 'oss'],
    ['Microsoft FOSS Fund', 'oss'],
    ['Upstash for Open Source', 'oss'],
  ]);
  assert.deepEqual(tracker.parseMarkdownCandidates(ambassadors, { category: 'ambassador' }).map(({ name, category }) => [name, category]), [
    ['GitHub Stars', 'ambassador'],
  ]);
});

test('dedupes URL variants and host-scoped slugs without discarding distinct programs', () => {
  const candidates = [
    program({ slug: 'different', name: 'First', url: 'https://acme.example/startups?ref=source#apply' }),
    program({ slug: 'other-acme', name: 'Second', url: 'https://docs.acme.example/program' }),
    program({ slug: 'ACME-CREDITS', name: 'Third', url: 'https://acme.example/new-startup-page' }),
    program({ slug: 'same-gh-owner', name: 'Fourth', url: 'https://github.com/known/project' }),
    program({ slug: 'unique-gh-owner', name: 'Fifth', url: 'https://github.com/fresh/program' }),
    program({ slug: 'repeat-gh-owner', name: 'Sixth', url: 'https://github.com/fresh/another-program' }),
    program({ slug: 'bad-url', name: 'Seventh', url: 'not a URL' }),
    program({ slug: 'gh-stars', name: 'GitHub Stars', url: 'https://stars.github.com/' }),
    program({ slug: 'acme-oss', name: 'Acme for Open Source', url: 'https://acme.example/open-source', category: 'oss' }),
    program({ slug: 'acme-credits', name: 'Acme Credits', url: 'https://another.example/startups' }),
  ];
  assert.equal(tracker.normalizeUrl(candidates[0].url), 'https://acme.example/startups');
  assert.deepEqual(tracker.dedupeCandidates(candidates, [program(), program({ url: 'https://github.com/Known/other' }), program({ url: 'https://github.com/enterprise/startups' })]), [1, 3, 4, 5, 7, 8, 9].map(index => candidates[index]));
  assert.deepEqual(tracker.dedupeCandidates([], []), []);
});

test('uses strict boundaries for deadlines and the 90-day stale window', () => {
  const records = [
    program({ slug: 'stale', checked_on: '2026-09-30', deadline: '2026-12-29' }),
    program({ slug: 'boundary', checked_on: '2026-10-01', deadline: TODAY }),
    program({ slug: 'no-deadline' }),
    program({ slug: 'future-deadline', deadline: '2027-01-01' }),
    program({ slug: 'closed', status: 'closed', checked_on: '2026-09-29', deadline: '2026-12-28' }),
  ];
  assert.deepEqual(tracker.findStaleAndExpired(records, TODAY), { expired: [records[0]], stale: [records[0], records[4]] });
  assert.deepEqual(tracker.findStaleAndExpired([], TODAY), { expired: [], stale: [] });
});

test('link checks are bounded and separate dead links, bot walls and failures', async () => {
  const statuses = [200, 403, 404, 410, 429, 500, 'TimeoutError'];
  const programs = statuses.map((status, i) => program({ url: `https://test.example/${i}` }));
  let active = 0;
  let peak = 0;
  const links = await tracker.checkProgramLinks(programs, {
    concurrency: 2,
    timeoutMs: 1000,
    async fetcher(url, { headers, signal }) {
      assert.match(headers['user-agent'], /Free-Credits-Tracker/);
      assert.ok(signal instanceof AbortSignal);
      peak = Math.max(peak, ++active);
      await new Promise(resolve => setImmediate(resolve));
      active--;
      const status = statuses[Number(url.split('/').at(-1))];
      if (status === 'TimeoutError') throw new DOMException('Timed out', status);
      return new Response('test', { status });
    },
  });
  assert.equal(peak, 2);
  assert.deepEqual(links.map(({ kind, status }) => [kind, status]), [
    ['ok', 200], ['blocked', 403], ['dead', 404], ['dead', 410], ['blocked', 429], ['error', 500], ['error', 'Timed out'],
  ]);
  assert.deepEqual(await tracker.checkProgramLinks([], { fetcher: assert.fail }), []);
});

test('discovery continues when a curated source fails and reports that failure', async () => {
  const sources = [
    { name: 'Up', category: 'oss', url: 'https://up.example/' },
    { name: 'Down', category: 'credits', url: 'https://down.example/' },
  ];
  const { candidates, sourceErrors } = await tracker.discoverPrograms([], {
    sources,
    async fetcher(url) {
      if (url === sources[1].url) return new Response('Unavailable', { status: 503 });
      return new Response('- [Good](https://good.example/oss) - Free for open source\n- [General project](https://general.example/)');
    },
  });
  assert.deepEqual(candidates.map(candidate => candidate.name), ['Good']);
  assert.deepEqual(sourceErrors, ['Down: HTTP 503']);
});

test('formats every finding in Markdown, with separate bot walls and escaped labels', () => {
  const entry = program({ name: 'Acme [Programs] @someone', deadline: '2026-12-29', checked_on: '2026-09-30' });
  const report = tracker.formatReport({
    today: TODAY,
    candidates: Array.from({ length: 21 }, (_, i) => ({ ...entry, category: 'oss', source: `Curated list ${i + 1}` })),
    links: [{ program: entry, kind: 'dead', status: 410 }, { program: entry, kind: 'blocked', status: 429 }],
    expired: [entry],
    stale: [entry],
    sourceErrors: ['Other list: HTTP 503'],
  });
  assert.match(report, /^# Free credits weekly tracker\n/);
  assert.match(report, /Findings to review\./);
  assert.match(report, /## New Candidates[\s\S]*### Credits \(0\)[\s\S]*### OSS \(21\)[\s\S]*### Ambassador \(0\)/);
  assert.match(report, /\[Acme &#91;Programs&#93; &#64;someone\]\(<https:\/\/www\.acme\.example\/startups\/>\) — source: Curated list/);
  assert.equal(report.match(/— source: Curated list \d+/g).length, 21);
  assert.match(report, /— source: Curated list 21\n/);
  assert.match(report, /## Broken\/Dead Links[\s\S]*HTTP 410[\s\S]*### Blocked or rate-limited[\s\S]*HTTP 429/);
  assert.match(report, /## Expired\/Stale Listings[\s\S]*deadline 2026-12-29[\s\S]*checked 2026-09-30/);
  assert.match(report, /Other list: HTTP 503/);
  const emptyReport = tracker.formatReport({ today: TODAY, discover: false, checkLinks: false });
  assert.match(emptyReport, /\nNo actionable findings\.\n/);
  assert.match(emptyReport, /Discovery skipped\./);
  assert.match(emptyReport, /Link checks skipped\./);
});

test('parses CLI check and report modes, with deterministic skip flags and invalid input', () => {
  assert.deepEqual(tracker.parseArgs(['--check-links']), { checkLinks: true, discover: false, out: undefined });
  assert.deepEqual(tracker.parseArgs(['--report']), { checkLinks: true, discover: true, out: undefined });
  assert.deepEqual(tracker.parseArgs(['--report', '--no-links', '--out', 'report.md']), { checkLinks: false, discover: true, out: 'report.md' });
  assert.deepEqual(tracker.parseArgs(['--report', '--no-discover']), { checkLinks: true, discover: false, out: undefined });
  assert.throws(() => tracker.parseArgs(['--discover', '--out']), /Unknown or incomplete/);
  assert.throws(() => tracker.parseArgs([]), /Use --check-links/);
});
