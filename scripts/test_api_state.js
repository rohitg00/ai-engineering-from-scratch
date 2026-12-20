const test = require('node:test');
const assert = require('node:assert/strict');
const { createLimiter } = require('../lib/agent-http');
const { readBounded } = require('../lib/read-bounded');
const { readTranslatedResource, isStaleResource } = require('../lib/agent-content');
const { lessonDocumentSeo } = require('../lib/lesson-document');
const translations = require('../lib/lesson-translations');
const lessonApi = require('../api/lesson');
const certificationApi = require('../api/certification');
const spec = require('../site/openapi.json');
const resource = require('../api/v1/resource');
const mcp = require('../api/mcp');

const PERCEPTRON = 'phases/03-deep-learning-core/01-the-perceptron';
const PERCEPTRON_CLEAN = '/learn/deep-learning-core/the-perceptron';
const HINDI = '# पर्सेप्ट्रोन\n\n> पर्सेप्ट्रॉन तंत्रिका नेटवर्क का परमाणु है।\n\n## अवधारणा\n\nएक न्यूरॉन एक निर्णय लेता है।\n';
const RETRY_CACHE = 'public, max-age=0, s-maxage=300, must-revalidate';

function recorder() {
  const output = { statusCode: 200, headers: {}, body: '' };
  const res = {
    setHeader(name, value) { output.headers[String(name).toLowerCase()] = String(value); },
    removeHeader(name) { delete output.headers[String(name).toLowerCase()]; },
    end(value) { output.body = value == null ? '' : String(value); },
  };
  Object.defineProperty(res, 'statusCode', { get() { return output.statusCode; }, set(value) { output.statusCode = value; } });
  return { output, res };
}

async function invoke(handler, req) {
  const { output, res } = recorder();
  await handler({ method: 'GET', headers: {}, socket: { remoteAddress: '192.0.2.1' }, ...req }, res);
  if (/json/.test(output.headers['content-type'] || '') && output.body) output.json = JSON.parse(output.body);
  return output;
}

const rpc = (handler, body, version = '2025-11-25') => invoke(handler, {
  method: 'POST', body,
  headers: { accept: 'application/json, text/event-stream', 'content-type': 'application/json', 'mcp-protocol-version': version },
});

function lessonAssets(overrides) {
  const assets = lessonApi.loadProductionAssets();
  const entry = Object.assign({}, assets.manifest.lessons[PERCEPTRON], { translations: ['hi'] });
  const lessons = Object.assign({}, assets.manifest.lessons, { [PERCEPTRON]: entry });
  return Object.assign({}, assets, { manifest: Object.assign({}, assets.manifest, { lessons }) }, overrides);
}

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('translation reader reports stale fallbacks separately from fresh content', async () => {
  let time = 0;
  let healthy = true;
  const read = translations.createTranslationReader({
    now: () => time,
    fetchImpl: () => Promise.resolve(healthy ? new Response(HINDI) : new Response('', { status: 502 })),
  });
  assert.deepEqual(await read.result('hi', PERCEPTRON), { markdown: HINDI, stale: false });
  healthy = false;
  time += 11 * 60 * 1000;
  assert.deepEqual(await read.result('hi', PERCEPTRON), { markdown: HINDI, stale: true });
  assert.equal(await read('hi', PERCEPTRON), HINDI);
  assert.deepEqual(await read.result('ar', PERCEPTRON), { markdown: null, stale: false });
  assert.equal(translations.readTranslationResult, translations.readTranslation.result);
});

test('translation cache eviction keeps pending fetches and last good copies', async () => {
  let time = 0;
  const calls = new Map();
  const slow = deferred();
  const pendingPath = 'phases/01-a/pending';
  const goodPath = 'phases/01-a/good';
  let goodHealthy = true;
  const read = translations.createTranslationReader({
    now: () => time,
    fetchImpl: url => {
      calls.set(url, (calls.get(url) || 0) + 1);
      if (url === translations.translationUrl('hi', pendingPath)) return slow.promise;
      if (url === translations.translationUrl('hi', goodPath)) return Promise.resolve(goodHealthy ? new Response(HINDI) : new Response('', { status: 502 }));
      return Promise.resolve(new Response('', { status: 404 }));
    },
  });
  const pending = read('hi', pendingPath);
  assert.equal(await read('hi', goodPath), HINDI);
  for (let index = 0; index < 200; index += 1) assert.equal(await read('hi', `phases/01-a/missing-${index}`), null);
  const again = read('hi', pendingPath);
  assert.equal(calls.get(translations.translationUrl('hi', pendingPath)), 1);
  slow.resolve(new Response(HINDI));
  assert.equal(await pending, HINDI);
  assert.equal(await again, HINDI);
  assert.equal(await read('hi', goodPath), HINDI);
  assert.equal(calls.get(translations.translationUrl('hi', goodPath)), 1);
  goodHealthy = false;
  time += 11 * 60 * 1000;
  assert.deepEqual(await read.result('hi', goodPath), { markdown: HINDI, stale: true });
});

test('paths without a translation source resolve as not found without fetching', async () => {
  let fetched = 0;
  const read = translations.createTranslationReader({ fetchImpl: () => { fetched += 1; return Promise.resolve(new Response(HINDI)); } });
  assert.equal(translations.canTranslate('hi', 'projects/dataset-split-auditor'), false);
  assert.equal(await read('hi', 'projects/dataset-split-auditor'), null);
  assert.equal(fetched, 0);

  const entry = { path: 'projects/x', kind: 'project', title: 'X', description: 'X', url: 'https://aiengineeringfromscratch.com/project.html?id=x', sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/projects/x/README.md', translations: ['hi'], markdown: '# X\n' };
  const readEntry = path => (path === entry.path ? entry : null);
  assert.equal(await readTranslatedResource(entry.path, 'hi', { read: readEntry }), null);
  const missing = await invoke(resource.createHandler({ read: readEntry, limit: () => true }), { headers: { accept: 'application/json' }, query: { path: entry.path, lang: 'hi' } });
  assert.equal(missing.statusCode, 404);
  const call = await rpc(mcp.createHandler({ read: readEntry, limit: () => true }), { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'read_resource', arguments: { path: entry.path, lang: 'hi' } } });
  assert.equal(call.json.result.isError, true);
});

test('resource API caches stale translations briefly and fresh translations normally', async () => {
  const entry = { path: 'phases/01-a/01-x', kind: 'lesson', title: 'X', description: 'X', url: 'https://aiengineeringfromscratch.com/learn/a/x', sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/01-a/01-x/docs/en.md', translations: ['hi'], markdown: '# X\n' };
  const read = path => (path === entry.path ? entry : null);
  for (const [stale, cache] of [[true, 'private, max-age=0, must-revalidate'], [false, 'private, max-age=300']]) {
    const readTranslation = () => Promise.resolve({ markdown: HINDI, stale });
    const translated = await readTranslatedResource(entry.path, 'hi', { read, readTranslation });
    assert.equal(isStaleResource(translated), stale);
    assert.equal(Object.keys(translated).includes('stale'), false);
    const handler = resource.createHandler({ read, limit: () => true, readTranslated: (path, lang, options) => readTranslatedResource(path, lang, { ...options, readTranslation }) });
    const response = await invoke(handler, { headers: { accept: 'application/json' }, query: { path: entry.path, lang: 'hi' } });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json.markdown, HINDI);
    assert.equal(response.headers['cache-control'], cache);
    for (const method of ['get', 'head']) assert.ok(spec.paths['/api/v1/resource'][method].responses['200'].headers['Cache-Control'].schema.enum.includes(cache));
  }
});

test('lesson pages cache stale translations briefly', async () => {
  const url = `${PERCEPTRON_CLEAN}?lang=hi`;
  for (const [result, cache] of [[{ markdown: HINDI, stale: true }, RETRY_CACHE], [{ markdown: HINDI, stale: false }, 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800']]) {
    const handler = lessonApi.createHandler({ loadAssets: () => lessonAssets(), readTranslation: () => Promise.resolve(result) });
    const response = await invoke(handler, { url });
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['content-language'], 'hi');
    assert.equal(response.headers['cache-control'], cache);
  }
});

test('lesson Markdown requests that reject HTML get 406 when no Markdown exists', async () => {
  const handler = lessonApi.createHandler({ loadAssets: () => lessonAssets({ readMarkdown() { throw new Error('ENOENT'); } }) });
  const url = PERCEPTRON_CLEAN;
  for (const method of ['GET', 'HEAD']) {
    const rejected = await invoke(handler, { method, url, headers: { accept: 'text/markdown' } });
    assert.equal(rejected.statusCode, 406);
    assert.equal(rejected.headers['content-type'], 'application/problem+json; charset=utf-8');
    assert.equal(rejected.headers['cache-control'], 'no-store');
    assert.equal(rejected.headers['content-language'], undefined);
    if (method === 'HEAD') assert.equal(rejected.body, '');
  }
  const fallback = await invoke(handler, { url, headers: { accept: 'text/markdown, text/html;q=0.5' } });
  assert.equal(fallback.statusCode, 200);
  assert.match(fallback.headers['content-type'], /^text\/html/);
  for (const method of ['GET', 'HEAD']) {
    const json = await invoke(handler, { method, url, headers: { accept: 'application/json' } });
    assert.equal(json.statusCode, 406);
    assert.equal(json.headers['content-type'], 'application/problem+json; charset=utf-8');
    assert.equal(json.headers['cache-control'], 'no-store');
    assert.equal(json.headers.vary, 'Accept, Accept-Encoding');
    if (method === 'GET') assert.equal(json.json.code, 'representation_not_supported');
    else assert.equal(json.body, '');
  }
  const jsonFallback = await invoke(handler, { url, headers: { accept: 'application/json, text/html;q=0.5' } });
  assert.equal(jsonFallback.statusCode, 200);
  assert.match(jsonFallback.headers['content-type'], /^text\/html/);
});

test('lesson lang=en redirects to the URL without lang', async () => {
  const handler = lessonApi.createHandler({ loadAssets: () => lessonAssets() });
  const response = await invoke(handler, { url: `${PERCEPTRON_CLEAN}?learningPath=x&lang=en` });
  assert.equal(response.statusCode, 308);
  assert.doesNotMatch(response.headers.location, /lang=/);
  const legacy = await invoke(handler, { url: `/lesson?path=${encodeURIComponent(PERCEPTRON)}&learningPath=x&lang=en` });
  assert.equal(legacy.statusCode, 308);
  assert.equal(legacy.headers.location, response.headers.location);
  const page = await invoke(handler, { url: response.headers.location });
  assert.equal(page.statusCode, 200);
  assert.doesNotMatch(page.body, /lang=en(?:&|")/);
});

test('lesson Content-Language is set only after the page renders', async () => {
  const handler = lessonApi.createHandler({ loadAssets: () => lessonAssets({ template: '<html lang="en"><body></body></html>' }) });
  const response = await invoke(handler, { url: PERCEPTRON_CLEAN });
  assert.equal(response.statusCode, 500);
  assert.equal(response.headers['content-language'], undefined);
  assert.equal(response.headers.vary, 'Accept, Accept-Encoding');
});

test('readBounded cancels oversized bodies and keeps the original error', async () => {
  let cancelled = 0;
  const body = new ReadableStream({ cancel() { cancelled += 1; } });
  await assert.rejects(readBounded({ headers: new Headers({ 'content-length': '999' }), body }, 10, 'too-large'), /too-large/);
  assert.equal(cancelled, 1);
  await assert.rejects(readBounded({ headers: new Headers({ 'content-length': '999' }), body: null }, 10, 'too-large'), /too-large/);
  const rejecting = { cancel: () => Promise.reject(new Error('cancel-failed')) };
  await assert.rejects(readBounded({ headers: new Headers({ 'content-length': '999' }), body: rejecting }, 10, 'too-large'), /too-large/);
  const reader = read => ({ headers: new Headers(), body: { getReader: () => ({ read, cancel: () => Promise.reject(new Error('cancel-failed')) }) } });
  await assert.rejects(readBounded(reader(() => Promise.reject(new Error('read-failed'))), 10), /read-failed/);
  let done = false;
  const text = await readBounded(reader(() => {
    if (done) return Promise.resolve({ done: true });
    done = true;
    return Promise.resolve({ done: false, value: new TextEncoder().encode('ok') });
  }), 10);
  assert.equal(text, 'ok');
});

test('a full limiter evicts clients under quota and keeps exhausted ones', () => {
  const limiter = createLimiter({ limit: 2, maxClients: 2, now: () => 1000, vercel: true });
  const call = address => {
    const { output, res } = recorder();
    limiter({ method: 'GET', headers: { 'x-vercel-forwarded-for': address } }, res);
    return output.statusCode;
  };
  assert.equal(call('192.0.2.1'), 200);
  assert.equal(call('2001:db8:1:2::1'), 200);
  assert.equal(call('2001:db8:1:2:ffff:ffff:ffff:ffff'), 200);
  assert.equal(call('198.51.100.7'), 200);
  assert.equal(call('203.0.113.9'), 200);
  assert.equal(call('2001:db8:1:2::5'), 429);
  assert.equal(call('::ffff:203.0.113.9'), 200);
  assert.equal(call('203.0.113.9'), 429);
});

test('a limiter full of exhausted clients refuses new clients', () => {
  const limiter = createLimiter({ limit: 1, maxClients: 2, now: () => 1000, vercel: true });
  const call = address => {
    const { output, res } = recorder();
    limiter({ method: 'GET', headers: { 'x-vercel-forwarded-for': address } }, res);
    return output.statusCode;
  };
  assert.equal(call('192.0.2.1'), 200);
  assert.equal(call('192.0.2.2'), 200);
  const { output, res } = recorder();
  limiter({ method: 'GET', headers: { 'x-vercel-forwarded-for': '192.0.2.3' } }, res);
  assert.equal(output.statusCode, 429);
  assert.match(output.headers.ratelimit, /r=0;/);
  assert.equal(call('192.0.2.1'), 429);
});

test('MCP accepts 2025-06-18 and parses each request body once', async () => {
  const handler = mcp.createHandler({ limit: () => true });
  const ping = await rpc(handler, { jsonrpc: '2.0', id: 1, method: 'ping' }, '2025-06-18');
  assert.equal(ping.statusCode, 200);
  assert.deepEqual(ping.json.result, {});
  const init = await rpc(handler, { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'state-test', version: '1' } } }, '2025-06-18');
  assert.equal(init.json.result.protocolVersion, '2025-06-18');
  const message = { jsonrpc: '2.0', id: 3, method: 'ping' };
  assert.deepEqual((await rpc(handler, JSON.stringify(message))).json.result, {});
  assert.deepEqual((await rpc(handler, Buffer.from(JSON.stringify(message)))).json.result, {});
  assert.equal((await rpc(handler, JSON.stringify(JSON.stringify(message)))).json.error.code, -32600);
});

test('lesson documents expose the stated time and learning objectives', () => {
  const lesson = '# T\n\n> Hook.\n\n**Type:** Build\n**Time:** ~75 minutes\n\n## Learning Objectives\n\n- Name the `five` [patterns](https://example.com).\n- Explain **why**.\n\n## The Problem\n\n- Not an objective.\n';
  const facts = lessonDocumentSeo(lesson, 'Fallback');
  assert.equal(facts.learningResourceType, 'Build');
  assert.equal(facts.timeRequired, 'PT75M');
  assert.equal(lessonDocumentSeo('# T\n\n**Time:** 1 hour 30 minutes\n', 'F').timeRequired, 'PT1H30M');
  assert.equal(lessonDocumentSeo('# T\n\n**Time:** ~4 hours across one simulated workweek\n', 'F').timeRequired, 'PT4H');
  for (const time of ['~8 to 12 hours', '2 hours or 3 hours', '1 hour and 30 more', 'a while']) assert.equal('timeRequired' in lessonDocumentSeo(`# T\n\n**Time:** ${time}\n`, 'F'), false, time);
  assert.deepEqual(lessonDocumentSeo('# T\n\n## Learning Objectives\n\n- Read `stop_reason` and __init__ **now**.\n', 'F').teaches, ['Read stop_reason and init now.']);
  const fenced = lessonDocumentSeo('# T\n\n```markdown\n**Type:** Learn\n**Time:** 15 minutes\n\n## Learning Objectives\n\n- Example only.\n```python\n```\n\n**Time:** ~45 minutes\n', 'F');
  assert.equal(fenced.timeRequired, 'PT45M');
  assert.equal('teaches' in fenced, false);
  assert.equal('learningResourceType' in fenced, false);
  assert.deepEqual(facts.teaches, ['Name the five patterns.', 'Explain why.']);
  assert.equal(lessonDocumentSeo('# T\n\n**Time:** 30 hours\n', 'F').timeRequired, 'PT30H');
  assert.equal(lessonDocumentSeo('# T\n\n**Time:** ~90 min\n', 'F').timeRequired, 'PT90M');
  const bare = lessonDocumentSeo('# T\n\n**Time:** a while\n\n## Learning Objectives\n\nNone listed.\n', 'F');
  assert.equal('timeRequired' in bare, false);
  assert.equal('teaches' in bare, false);
});

test('lesson documents keep the first H1 as the title', () => {
  assert.equal(lessonDocumentSeo('# First Title\n\n> Hook.\n\n## Part\n\nBody text.\n\n# Second Title\n', 'Fallback').title, 'First Title');
});

test('lesson errors negotiate HTML, Markdown, and problem details', async () => {
  const handler = lessonApi.createHandler({ loadAssets: () => lessonAssets() });
  const url = '/learn/deep-learning-core/no-such-lesson';
  const html = await invoke(handler, { url, headers: { accept: 'text/html,*/*;q=0.8' } });
  assert.equal(html.statusCode, 404);
  assert.equal(html.headers['content-type'], 'text/html; charset=utf-8');
  assert.match(html.body, /<h1>Lesson not found<\/h1>/);
  const markdown = await invoke(handler, { url, headers: { accept: 'text/markdown' } });
  assert.equal(markdown.statusCode, 404);
  assert.equal(markdown.headers['content-type'], 'text/markdown; charset=utf-8');
  assert.equal(markdown.headers.vary, 'Accept, Accept-Encoding');
  assert.match(markdown.body, /^# Lesson not found\n/);
  assert.match(markdown.body, /\]\(\/llms\.txt\)/); assert.match(markdown.body, /\]\(\/sitemap\.xml\)/);
  const json = await invoke(handler, { url, headers: { accept: 'application/json' } });
  assert.equal(json.statusCode, 404);
  assert.equal(json.headers['content-type'], 'application/problem+json; charset=utf-8');
  assert.equal(json.json.code, 'resource_not_found');
  const suffix = await invoke(handler, { url: `${url}.md`, headers: { accept: 'application/json' } });
  assert.equal(suffix.statusCode, 404);
  assert.equal(suffix.headers['content-type'], 'text/markdown; charset=utf-8');
  const post = await invoke(handler, { url: PERCEPTRON_CLEAN, method: 'POST', headers: { accept: 'application/json' } });
  assert.equal(post.statusCode, 405); assert.equal(post.headers.allow, 'GET, HEAD'); assert.equal(post.json.code, 'method_not_allowed');
  const broken = lessonApi.createHandler({ loadAssets: () => { throw new Error('private detail'); } });
  const unavailable = await invoke(broken, { url: PERCEPTRON_CLEAN, headers: { accept: 'application/json' } });
  assert.equal(unavailable.statusCode, 500); assert.equal(unavailable.json.code, 'content_unavailable');
  assert.doesNotMatch(unavailable.body, /private detail/);
});

test('lesson pages return the served Markdown as a typed JSON document on request', async () => {
  const handler = lessonApi.createHandler({ loadAssets: () => lessonAssets() });
  const json = await invoke(handler, { url: PERCEPTRON_CLEAN, headers: { accept: 'application/json' } });
  assert.equal(json.statusCode, 200);
  assert.equal(json.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(json.headers.vary, 'Accept, Accept-Encoding');
  const schema = spec.paths['/learn/{phase}/{lesson}'].get.responses['200'].content['application/json'].schema;
  assert.deepEqual(Object.keys(json.json).sort(), [...schema.required].sort());
  assert.equal(json.json.path, PERCEPTRON);
  assert.equal(json.json.kind, 'lesson');
  assert.equal(json.json.lang, 'en');
  assert.equal(json.json.url, `https://aiengineeringfromscratch.com${PERCEPTRON_CLEAN}`);
  const markdown = await invoke(handler, { url: PERCEPTRON_CLEAN, headers: { accept: 'text/markdown' } });
  assert.equal(json.json.markdown, markdown.body);
  for (const accept of ['*/*', 'text/html, application/json', undefined]) {
    const html = await invoke(handler, { url: PERCEPTRON_CLEAN, headers: { accept } });
    assert.equal(html.headers['content-type'], 'text/html; charset=utf-8', accept);
  }
});

test('certification errors negotiate HTML, Markdown, and problem details', async () => {
  const url = '/certification?id=no-such-track';
  const query = { id: 'no-such-track' };
  for (const [accept, type] of [['text/html', 'text/html'], ['text/markdown', 'text/markdown'], ['application/json', 'application/problem+json']]) {
    const response = await invoke(certificationApi, { url, query, headers: { accept } });
    assert.equal(response.statusCode, 404, accept);
    assert.equal(response.headers['content-type'], `${type}; charset=utf-8`, accept);
  }
  const post = await invoke(certificationApi, { url, query, method: 'POST', headers: { accept: 'application/json' } });
  assert.equal(post.statusCode, 405); assert.equal(post.json.code, 'method_not_allowed');
});
