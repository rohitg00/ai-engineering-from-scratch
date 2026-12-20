const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { createPortfolioSource, validateFeed } = require('./portfolio-source');

const item = { id: '/blog/example/', url: 'https://rohitghumare.com/blog/example/', kind: 'blog', title: 'An example', description: 'A practical example', datePublished: '2026-10-08' };
const guide = { id: '/guides/example/', url: 'https://rohitghumare.com/guides/example/', kind: 'guide', title: 'A guide', description: 'An undated walkthrough' };
function feed(items = [item, guide]) { return { version: 1, homeUrl: 'https://rohitghumare.com', items }; }
function json(value) { return new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } }); }

test('feed supports undated guides and rejects off-origin, duplicate, mismatched and traversal entries', () => {
  assert.deepEqual(validateFeed(feed()), [item, guide]);
  for (const entry of [{ ...item, url: 'https://example.com/blog/example/' }, { ...item, id: '/blog/../private/' },
    { ...item, kind: 'guide' }, { ...item, datePublished: 'tomorrow' }, { ...item, title: '' }]) {
    assert.throws(() => validateFeed(feed([entry])));
  }
  assert.throws(() => validateFeed(feed([item, item])));
  assert.throws(() => validateFeed({ ...feed(), version: 2 }));
});

test('cache coalesces requests and refreshes source edits, additions, and removals without a build', async () => {
  let now = 0;
  let entries = [item];
  let calls = 0;
  const source = createPortfolioSource({ now: () => now, ttl: 100, fetchImpl: async (url, options) => {
    calls++;
    assert.equal(url, 'https://rohitghumare.com/api/content');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal);
    return json(feed(entries));
  } });
  await Promise.all([source.getFeed(), source.getFeed(), source.getFeed()]);
  assert.equal(calls, 1);
  entries = [{ ...item, title: 'Edited title' }, guide];
  assert.equal((await source.getFeed()).value[0].title, item.title);
  now = 101;
  assert.deepEqual((await source.getFeed()).value.map(entry => entry.title), ['Edited title', 'A guide']);
  entries = [guide];
  now = 202;
  assert.deepEqual((await source.getFeed()).value, [guide]);
  assert.equal(calls, 3);
});

test('bounded stale cache covers outages but cold and expired failures remain errors', async () => {
  let now = 0;
  let fail = false;
  const source = createPortfolioSource({ now: () => now, ttl: 100, staleTtl: 500, fetchImpl: async () => {
    if (fail) throw new Error('offline');
    return json(feed());
  } });
  assert.equal((await source.getFeed()).stale, false);
  fail = true;
  now = 101;
  assert.equal((await source.getFeed()).stale, true);
  now = 501;
  await assert.rejects(source.getFeed(), /offline/);
  const cold = createPortfolioSource({ fetchImpl: async () => { throw new Error('offline'); } });
  await assert.rejects(cold.getFeed(), /offline/);
});

test('reading the entire catalog cannot evict the feed needed during an outage', async () => {
  let offline = false;
  let now = 0;
  const source = createPortfolioSource({ now: () => now, ttl: 100, fetchImpl: async url => {
    if (offline) throw new Error('offline');
    if (url.endsWith('/api/content')) return json(feed());
    return new Response('article', { headers: { 'Content-Type': 'text/html' } });
  } });
  await source.getFeed();
  for (let index = 0; index < 80; index++) {
    const id = `/blog/post-${index}/`;
    await source.getArticle({ id, url: 'https://rohitghumare.com' + id });
  }
  offline = true;
  now = 101;
  assert.deepEqual(await source.getFeed(), { value: [item, guide], stale: true });
});

test('source checks status, MIME, payload limits, and fixed article URLs', async () => {
  for (const response of [new Response('missing', { status: 404 }), new Response('<html>wrong</html>'),
    new Response('{}', { headers: { 'Content-Type': 'application/json', 'Content-Length': '3000000' } }),
    new Response('x'.repeat(2100000), { headers: { 'Content-Type': 'application/json' } })]) {
    await assert.rejects(createPortfolioSource({ fetchImpl: async () => response }).getFeed());
  }
  const source = createPortfolioSource({ fetchImpl: async (url, options) => {
    assert.equal(url, item.url);
    assert.equal(options.headers.Accept, 'text/html');
    return new Response('<html>full article</html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  } });
  assert.equal((await source.getArticle(item)).value, '<html>full article</html>');
  assert.throws(() => source.getArticle({ ...item, url: 'http://localhost/admin' }));
});

test('a malformed article update cannot replace previously validated reader content', async () => {
  let now = 0;
  let html = 'valid article';
  const source = createPortfolioSource({ now: () => now, ttl: 100, fetchImpl: async () => new Response(html, { headers: { 'Content-Type': 'text/html' } }) });
  function transform(value) {
    if (value !== 'valid article') throw new Error('canonical mismatch');
    return 'validated reader';
  }
  assert.deepEqual(await source.getArticle(item, transform), { value: 'validated reader', stale: false });
  now = 101;
  html = 'invalid replacement';
  assert.deepEqual(await source.getArticle(item, transform), { value: 'validated reader', stale: true });
});

async function invoke(handler, req = {}) {
  const headers = {};
  let body = '';
  const res = { setHeader(name, value) { headers[name.toLowerCase()] = value; }, end(value) { body = value; } };
  await handler({ method: 'GET', url: '/blogs', ...req }, res);
  return { status: res.statusCode, headers, body };
}

test('collection is server-rendered, escapes metadata, and sends readers to local full articles', async () => {
  const { createHandler } = require('../api/blogs');
  const handler = createHandler({ source: { getFeed: async () => ({ value: [{ ...item, title: '<script>bad</script>', description: 'A & B' }, guide] }) } });
  const result = await invoke(handler);
  assert.equal(result.status, 200);
  assert.match(result.body, /href="\/blog\/example"/);
  assert.match(result.body, /href="\/guides\/example"/);
  assert.doesNotMatch(result.body, /href="\/(?:blog|guides)\/[a-z0-9-]+\/"/);
  assert.match(result.body, /&lt;script&gt;bad&lt;\/script&gt;/);
  assert.match(result.body, /A &amp; B/);
  assert.doesNotMatch(result.body, /rohitghumare\.com|Writing is temporarily unavailable/);
  assert.match(result.body, /rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/blogs"/);
  assert.match(result.headers['cache-control'], /s-maxage=300/);
  const head = await invoke(handler, { method: 'HEAD' });
  assert.equal(head.body, '');
  assert.equal(Number(head.headers['content-length']), Buffer.byteLength(result.body));
  const query = await invoke(handler, { url: '/api/blogs?path=' + encodeURIComponent(item.id), query: { path: item.id } });
  assert.equal(query.body, result.body);
  const trailing = await invoke(handler, { url: '/blogs/?search=agent' });
  assert.equal(trailing.status, 308);
  assert.equal(trailing.headers.location, '/blogs?search=agent');
});

test('article reader preserves interactive content and original canonical while keeping links local', async () => {
  const { createHandler } = require('../api/blogs');
  const html = `<!DOCTYPE html><html><head><link rel="canonical" href="${item.url}"><title>Example</title></head><body><article><h1>Example</h1><p>Full article text</p><a href="${guide.url}">Next</a><button id="replay">Replay</button><script>document.getElementById('replay').onclick=function(){this.textContent='Played'}</script></article></body></html>`;
  const handler = createHandler({ article: true, source: { getFeed: async () => ({ value: [item, guide] }), getArticle: async (_, transform) => ({ value: transform(html) }) } });
  const result = await invoke(handler, { url: item.id, query: { path: guide.id } });
  assert.equal(result.status, 200);
  assert.match(result.body, /Full article text/);
  assert.match(result.body, /rel="canonical" href="https:\/\/rohitghumare\.com\/blog\/example\/"/);
  assert.match(result.body, /href="\/guides\/example\/"/);
  assert.match(result.body, /this.textContent='Played'/);
});

test('missing and invalid paths never fetch arbitrary articles; failures and methods are uncached', async () => {
  const { createHandler } = require('../api/blogs');
  let requested = 0;
  const handler = createHandler({ article: true, source: { getFeed: async () => ({ value: [item] }), getArticle: async () => { requested++; } } });
  for (const value of ['/blog/missing/', '/blog/../../secret/', [item.id], ['x', 'y'], 'https://evil.test/']) {
    const result = await invoke(handler, { url: '/api/writing', query: { path: value } });
    assert.equal(result.status, 404);
    assert.equal(result.headers['cache-control'], 'no-store');
  }
  assert.equal(requested, 0);
  const method = await invoke(handler, { method: 'POST' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.allow, 'GET, HEAD');
  const failing = createHandler({ source: { getFeed: async () => { throw new Error('fixture outage'); } } });
  const result = await invoke(failing);
  assert.equal(result.status, 503);
  assert.equal(result.headers['x-robots-tag'], 'noindex');
  assert.doesNotMatch(result.body, /fixture outage|rohitghumare/);
});

function liveSite() {
  const state = { now: 0, entries: [item, guide], down: false, feedCalls: 0 };
  const page = entry => `<!DOCTYPE html><html><head><link rel="canonical" href="${entry.url}"><title>${entry.title}</title></head><body><article><h1>${entry.title}</h1><p>Full text of ${entry.id}</p></article></body></html>`;
  const source = createPortfolioSource({ now: () => state.now, fetchImpl: async url => {
    if (state.down) throw new Error('offline');
    if (url === 'https://rohitghumare.com/api/content') {
      state.feedCalls++;
      return json(feed(state.entries));
    }
    return new Response(page(state.entries.find(entry => entry.url === url)), { headers: { 'Content-Type': 'text/html' } });
  } });
  const { createHandler } = require('../api/blogs');
  state.list = createHandler({ source });
  state.read = createHandler({ source, article: true });
  return state;
}

function listedArticles(result) {
  if (/^text\/markdown/.test(result.headers['content-type'])) {
    return Array.from(result.body.matchAll(/^- \[[^\n]*?\]\(https:\/\/aiengineeringfromscratch\.com(\/(?:blog|guides)\/[a-z0-9-]+)\)/gm), match => match[1]);
  }
  return Array.from(result.body.matchAll(/<article class="writing-card"[^>]*>[\s\S]*?<h2><a href="([^"]+)">/g), match => match[1]);
}

const MARKDOWN_REQUESTS = [{ url: '/blogs.md' }, { url: '/blogs', headers: { accept: 'text/markdown' } }, { url: '/api/blogs?format=md', query: { format: 'md' } }];
const HTML_REQUESTS = [{}, { headers: { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } }, { headers: { accept: '*/*' } }];

test('an article published after the build is listed and served in HTML and in Markdown without a deploy', async () => {
  const site = liveSite();
  for (const request of HTML_REQUESTS) {
    const page = await invoke(site.list, request);
    assert.equal(page.status, 200);
    assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
    assert.equal(page.headers['cache-control'], 'public, max-age=0, s-maxage=300, must-revalidate');
    assert.equal(page.headers.link, undefined);
    assert.equal(page.headers['x-robots-tag'], undefined);
    assert.deepEqual(listedArticles(page), ['/blog/example', '/guides/example']);
    assert.match(page.body, /rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/blogs"/);
  }
  const fresh = { id: '/blog/published-after-the-build/', url: 'https://rohitghumare.com/blog/published-after-the-build/', kind: 'blog', title: 'Published after the build', description: 'A new article', datePublished: '2026-12-04' };
  assert.equal((await invoke(site.read, { url: '/blog/published-after-the-build' })).status, 404);
  site.entries = [fresh, item, guide];
  site.now = 5 * 60 * 1000;
  const expected = ['/blog/published-after-the-build', '/blog/example', '/guides/example'];
  const html = await invoke(site.list);
  assert.deepEqual(listedArticles(html), expected);
  assert.equal(JSON.parse(/<script id="writing-schema" type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html.body)[1])['@graph'][0].mainEntity.numberOfItems, 3);
  for (const request of MARKDOWN_REQUESTS) {
    const markdown = await invoke(site.list, request);
    assert.equal(markdown.status, 200, request.url);
    assert.equal(markdown.headers['content-type'], 'text/markdown; charset=utf-8');
    assert.equal(markdown.headers['cache-control'], html.headers['cache-control']);
    assert.deepEqual(listedArticles(markdown), expected, request.url);
  }
  assert.equal(site.feedCalls, 2, 'HTML and Markdown read one shared run-time feed, fetched once per cache window');
  for (const url of ['/blog/published-after-the-build', '/blog/published-after-the-build/']) {
    for (const headers of [{}, { accept: 'text/markdown' }]) {
      const article = await invoke(site.read, { url, headers });
      assert.equal(article.status, 200, url);
      assert.equal(article.headers['content-type'], 'text/html; charset=utf-8');
      assert.equal(article.headers['cache-control'], 'public, max-age=0, s-maxage=300, must-revalidate');
      assert.equal(article.headers.link, undefined);
      assert.equal(article.headers['x-robots-tag'], undefined);
      assert.equal(article.headers.location, undefined);
      assert.match(article.body, /Full text of \/blog\/published-after-the-build\//);
      assert.deepEqual(Array.from(article.body.matchAll(/<link rel="canonical" href="([^"]+)">/g), match => match[1]), [fresh.url]);
      assert.doesNotMatch(article.body, /Markdown|\.md\b/);
    }
  }
  const noSuffix = await invoke(site.read, { url: '/blog/published-after-the-build.md' });
  assert.equal(noSuffix.status, 404, 'an article has no Markdown URL');
  assert.equal(noSuffix.headers['content-type'], 'text/html; charset=utf-8');
});

test('a source outage degrades the Markdown collection exactly as it degrades the HTML one', async () => {
  const site = liveSite();
  await invoke(site.list);
  site.down = true;
  site.now = 5 * 60 * 1000;
  const requests = HTML_REQUESTS.concat(MARKDOWN_REQUESTS);
  for (const request of requests) {
    const stale = await invoke(site.list, request);
    assert.equal(stale.status, 200, JSON.stringify(request));
    assert.equal(stale.headers['cache-control'], 'public, max-age=0, s-maxage=30, must-revalidate');
    assert.deepEqual(listedArticles(stale), ['/blog/example', '/guides/example']);
  }
  site.now = 25 * 60 * 60 * 1000;
  const cold = liveSite();
  cold.down = true;
  const logged = console.error;
  console.error = () => {};
  try {
    for (const state of [site, cold]) {
      for (const request of requests) {
        const failed = await invoke(state.list, request);
        assert.equal(failed.status, 503, JSON.stringify(request));
        assert.equal(failed.headers['cache-control'], 'no-store');
        assert.equal(failed.headers['x-robots-tag'], 'noindex');
        assert.equal(failed.headers['content-type'], 'text/html; charset=utf-8');
        assert.doesNotMatch(failed.body, /No articles or guides have been published yet|offline/);
      }
    }
  } finally {
    console.error = logged;
  }
  cold.down = false;
  assert.deepEqual(listedArticles(await invoke(cold.list, MARKDOWN_REQUESTS[0])), ['/blog/example', '/guides/example'], 'a failed request leaves no empty list behind');
});

test('no Markdown route and no Link or noindex header rule matches an article URL', async t => {
  const config = require('../vercel.json');
  const source = rule => rule.src || rule.source;
  const named = Object.fromEntries(['routes', 'rewrites', 'redirects', 'headers'].map(kind => [kind, config[kind].map(source).filter(value => /blog|guides/.test(value))]));
  assert.deepEqual(named.routes, ['/blogs(?:\\.html)?/', '/blogs', '/(blog|guides)/([a-z0-9][a-z0-9-]*)/?']);
  assert.deepEqual(named.rewrites, ['/blogs.md']);
  assert.deepEqual(named.redirects, ['/blogs.html', '/:section(blog|guides)']);
  assert.equal(named.headers.length, 1);
  assert.match(named.headers[0], /^\/\(blogs\|/);
  const articleRoute = config.routes.findIndex(rule => rule.dest === '/api/writing?path=/$1/$2/');
  for (const pathname of ['/blog/example', '/blog/example/', '/guides/example', '/guides/example/']) {
    assert.equal(config.routes.findIndex(rule => new RegExp('^' + rule.src + '$').test(pathname)), articleRoute, pathname);
  }
  for (const pathname of ['/blog/example.md', '/guides/example.md']) {
    assert.equal(config.routes.some(rule => new RegExp('^' + rule.src + '$').test(pathname)), false, pathname);
  }

  const realFetch = globalThis.fetch;
  const page = entry => `<!DOCTYPE html><html><head><link rel="canonical" href="${entry.url}"><title>${entry.title}</title></head><body><article><h1>${entry.title}</h1></article></body></html>`;
  globalThis.fetch = async (url, options) => {
    const target = String(url);
    if (target === 'https://rohitghumare.com/api/content') return json(feed());
    const entry = [item, guide].find(candidate => candidate.url === target);
    if (entry) return new Response(page(entry), { headers: { 'Content-Type': 'text/html' } });
    return realFetch(url, options);
  };
  t.after(() => { globalThis.fetch = realFetch; });
  for (const name of ['../api/blogs', '../api/writing', '../scripts/serve-agent-site', './portfolio-source']) delete require.cache[require.resolve(name)];
  const { createServer } = require('../scripts/serve-agent-site');
  const server = createServer().listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const entry of [item, guide]) {
    const clean = entry.id.replace(/\/$/, '');
    const plain = await realFetch(base + clean, { redirect: 'manual' });
    const html = await plain.text();
    assert.equal(plain.status, 200, clean);
    assert.deepEqual(Array.from(html.matchAll(/<link rel="canonical" href="([^"]+)">/g), match => match[1]), [entry.url]);
    for (const accept of ['text/markdown', 'text/markdown, text/html;q=0.5']) {
      const negotiated = await realFetch(base + clean, { headers: { Accept: accept }, redirect: 'manual' });
      assert.equal(negotiated.status, 200, clean);
      assert.match(negotiated.headers.get('content-type'), /^text\/html/);
      assert.equal(negotiated.headers.get('link'), null);
      assert.equal(negotiated.headers.get('x-robots-tag'), null);
      assert.equal(await negotiated.text(), html);
    }
    const suffix = await realFetch(`${base}${clean}.md`, { redirect: 'manual' });
    assert.equal(suffix.status, 404, `${clean}.md`);
    assert.equal(suffix.headers.get('link'), null);
    assert.doesNotMatch(suffix.headers.get('content-type') || '', /markdown/);
  }
  const list = await realFetch(`${base}/blogs`);
  assert.equal(list.status, 200);
  assert.match(list.headers.get('content-type'), /^text\/html/);
  assert.deepEqual(listedArticles({ headers: { 'content-type': 'text/html' }, body: await list.text() }), ['/blog/example', '/guides/example']);
  const markdown = await realFetch(`${base}/blogs.md`);
  assert.equal(markdown.status, 200);
  assert.equal(markdown.headers.get('link'), '<https://aiengineeringfromscratch.com/blogs>; rel="alternate"; type="text/html"');
  assert.deepEqual(listedArticles({ headers: { 'content-type': 'text/markdown' }, body: await markdown.text() }), ['/blog/example', '/guides/example']);
  for (const [from, to] of [['/blog', '/blogs'], ['/guides', '/blogs'], ['/blogs.html', '/blogs']]) {
    const redirect = await realFetch(base + from, { redirect: 'manual' });
    assert.equal(redirect.status, 308, from);
    assert.equal(redirect.headers.get('location'), to);
  }
});

test('writing routes precede static files and package the collection template', () => {
  const config = require('../vercel.json');
  for (const pathname of ['/blogs', item.id, guide.id, item.id.replace(/\/$/, ''), guide.id.replace(/\/$/, '')]) {
    const route = config.routes.find(entry => new RegExp('^' + entry.src + '$').test(pathname));
    assert.ok(route, pathname);
    assert.match(route.dest, /^\/api\/(blogs|writing)/);
  }
  assert.equal(config.routes.some(entry => entry.dest && new RegExp('^' + entry.src + '$').test('/blogs.html')), false);
  assert.ok(config.redirects.some(rule => rule.source === '/blogs.html' && rule.destination === '/blogs' && rule.permanent));
  assert.ok(config.redirects.some(rule => rule.source === '/:section(blog|guides)' && rule.destination === '/blogs' && rule.permanent));
  const trailing = config.routes.find(entry => new RegExp('^' + entry.src + '$').test('/blogs/'));
  assert.equal(trailing.status, 308);
  assert.equal(trailing.headers.Location, '/blogs');
  assert.equal(config.functions['api/blogs.js'].includeFiles, 'site/blogs.html');
  assert.match(fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'curriculum.yml'), 'utf8'), /node --test site\/test_portfolio_sync.js site\/test_writing_mirror.js/);
});
