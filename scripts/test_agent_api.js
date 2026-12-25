const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createLimiter, quality, prefersJson, errorRepresentation } = require('../lib/agent-http');
const { search, readResource, readTranslatedResource, InputError } = require('../lib/agent-content');
const { TRANSLATION_LANGUAGES } = require('../lib/lesson-translations');
const catalog = require('../api/v1/catalog');
const resource = require('../api/v1/resource');
const mcp = require('../api/mcp');
const apiIndex = require('../api/v1/index');
const notFound = require('../api/not-found');
const pageNotFound = require('../api/page-not-found');
const spec = require('../site/openapi.json');

async function invoke(handler, { method = 'GET', accept = 'application/json', query = {}, headers = {}, body, address = '192.0.2.1' } = {}) {
  const output = { headers: {}, body: '' };
  const res = { statusCode: 200, setHeader(name, value) { output.headers[name.toLowerCase()] = value; }, removeHeader(name) { delete output.headers[name.toLowerCase()]; }, end(value = '') { output.body = value; output.status = this.statusCode; } };
  await handler({ method, headers: { accept, ...headers }, query, body, socket: { remoteAddress: address } }, res);
  if (output.body && /json/.test(output.headers['content-type'])) output.json = JSON.parse(output.body);
  return output;
}
const rpc = (handler, body, overrides = {}) => invoke(handler, { method: 'POST', accept: 'application/json, text/event-stream', headers: { 'content-type': 'application/json', 'mcp-protocol-version': '2025-11-25' }, body, ...overrides });

test('catalog paginates stable unique paths and validates typed inputs', () => {
  const first = search({ limit: 2 }); const next = search({ limit: 2, offset: first.nextOffset });
  assert.ok(first.total >= 600); assert.equal(first.items.length, 2);
  assert.equal(new Set([...first.items, ...next.items].map(item => item.path)).size, 4);
  assert.equal(search({ q: 'unmatched-term-3c57caa' }).nextOffset, null);
  assert.equal(search({ offset: 10000 }).items.length, 0);
  assert.ok(search({ q: 'attention', kind: 'lesson' }).items.every(item => item.kind === 'lesson'));
  for (const args of [{ q: [] }, { limit: 51 }, { limit: 0 }, { limit: 1.2 }, { offset: -1 }, { q: 'a'.repeat(201) }, { kind: 'unknown' }, { extra: 1 }, null]) assert.throws(() => search(args), InputError);
});

test('resource returns exact source without permitting traversal or URL fetching', () => {
  const fs = require('node:fs');
  const entry = readResource('phases/00-setup-and-tooling/01-dev-environment');
  assert.equal(entry.markdown, fs.readFileSync(require('node:path').join(__dirname, '../', entry.path, 'docs/en.md'), 'utf8'));
  for (const path of ['../../.env', '__proto__', 'constructor', 'https://example.com/', '/etc/passwd']) assert.equal(readResource(path), null);
  for (const path of [undefined, [], '', 'a'.repeat(241)]) assert.throws(() => readResource(path), InputError);
});

test('REST methods, Accept, query errors, HEAD, missing content, and service failures', async () => {
  for (const [handler, query] of [[catalog.createHandler(), { q: 'attention', limit: '2' }], [resource.createHandler(), { path: 'projects/dataset-split-auditor' }]]) {
    const get = await invoke(handler, { query }); assert.equal(get.status, 200);
    assert.equal(get.headers['cache-control'], 'private, max-age=300');
    assert.equal(get.headers['ratelimit-policy'], '"client-instance";q=120;w=60'); assert.match(get.headers.ratelimit, /^"client-instance";r=119;t=\d+$/);
    const head = await invoke(handler, { query, method: 'HEAD' }); assert.equal(head.status, 200); assert.equal(head.body, '');
    assert.match(head.headers.ratelimit, /^"client-instance";r=118;t=\d+$/);
    assert.deepEqual({ ...head.headers, ratelimit: get.headers.ratelimit }, get.headers);
    const rejected = await invoke(handler, { query, accept: 'text/html' }); assert.equal(rejected.status, 406);
    assert.equal(rejected.headers['cache-control'], 'no-store'); assert.match(rejected.headers.ratelimit, /r=\d+/);
    const post = await invoke(handler, { method: 'POST' }); assert.equal(post.status, 405); assert.equal(post.headers.allow, 'GET, HEAD');
  }
  for (const query of [{ limit: ['1','2'] }, { q: ['a','b'] }, { limit: '1.2' }, { offset: '-1' }, { kind: '__proto__' }, { other: 'x' }]) assert.equal((await invoke(catalog.createHandler(), { query })).status, 400);
  assert.equal((await invoke(resource.createHandler(), { query: { path: ['a','b'] } })).status, 400);
  const missing = await invoke(resource.createHandler(), { query: { path: 'missing' } }); assert.equal(missing.status, 404); assert.match(missing.json.hint, /catalog/);
  const unavailable = await invoke(catalog.createHandler({ queryCatalog() { throw new Error('private filesystem detail'); } }));
  assert.equal(unavailable.status, 503); assert.doesNotMatch(unavailable.body, /private filesystem/);
});

test('quota headers reflect enforcement and reset with no cached or negative quotas', async () => {
  let time = 1000;
  const handler = mcp.createHandler({ limit: createLimiter({ limit: 2, windowSeconds: 60, now: () => time, vercel: false }) });
  const message = { jsonrpc: '2.0', id: 1, method: 'ping' };
  const first = await rpc(handler, message); assert.equal(first.headers['ratelimit-policy'], '"client-instance";q=2;w=60');
  assert.equal(first.headers.ratelimit, '"client-instance";r=1;t=60');
  await rpc(handler, message); time += 1500;
  const blocked = await rpc(handler, message); assert.equal(blocked.status, 429); assert.equal(blocked.headers['retry-after'], '59');
  assert.equal(blocked.headers.ratelimit, '"client-instance";r=0;t=59'); assert.equal(blocked.json.status, 429); assert.equal(blocked.headers['cache-control'], 'no-store');
  time = 61000; assert.equal((await rpc(handler, message)).status, 200);
});

test('local clients have independent quotas and cannot rotate forwarding headers to bypass them', async () => {
  const handler = catalog.createHandler({ limit: createLimiter({ limit: 1, vercel: false }) });
  assert.equal((await invoke(handler)).status, 200);
  assert.equal((await invoke(handler, { headers: { 'x-forwarded-for': '192.0.2.2', 'x-vercel-forwarded-for': '192.0.2.2', 'x-real-ip': '192.0.2.2' } })).status, 429);
  assert.equal((await invoke(handler, { address: '192.0.2.2' })).status, 200);
  const head = await invoke(handler, { method: 'HEAD' });
  assert.equal(head.status, 429); assert.equal(head.body, '');
});

test('Vercel quotas use only the platform client IP and key IPv6 clients by /64', async () => {
  const handler = catalog.createHandler({ limit: createLimiter({ limit: 1, vercel: true }) });
  const headers = { 'x-vercel-forwarded-for': '2001:db8::1' };
  assert.equal((await invoke(handler, { headers })).status, 200);
  assert.equal((await invoke(handler, { headers: { ...headers, 'x-forwarded-for': '192.0.2.2' }, address: '192.0.2.9' })).status, 429);
  assert.equal((await invoke(handler, { headers: { 'x-vercel-forwarded-for': '2001:0db8:0:0:0:0:0:1' } })).status, 429);
  assert.equal((await invoke(handler, { headers: { 'x-vercel-forwarded-for': '2001:db8::2' } })).status, 429);
  assert.equal((await invoke(handler, { headers: { 'x-vercel-forwarded-for': '2001:db8:0:0:ffff::9' } })).status, 429);
  assert.equal((await invoke(handler, { headers: { 'x-vercel-forwarded-for': '2001:db8:0:1::1' } })).status, 200);
  assert.equal((await invoke(handler)).status, 200);
  for (const value of ['invalid', 'fe80::1%lo0', '192.0.2.1, 192.0.2.2', ['192.0.2.1'], 'x'.repeat(10000)]) {
    assert.equal((await invoke(handler, { headers: { 'x-vercel-forwarded-for': value }, address: '192.0.2.10' })).status, 429);
  }
});

test('client tracking is bounded by evicting the oldest client and recovers on reset', async () => {
  let time = 1000;
  const handler = catalog.createHandler({ limit: createLimiter({ limit: 2, maxClients: 2, now: () => time, vercel: false }) });
  for (const address of ['192.0.2.1', '192.0.2.2']) assert.equal((await invoke(handler, { address })).status, 200);
  const capacity = await invoke(handler, { address: '192.0.2.3' });
  assert.equal(capacity.status, 200);
  assert.equal((await invoke(handler, { address: '192.0.2.2' })).status, 200);
  assert.equal((await invoke(handler, { address: '192.0.2.2' })).status, 429);
  assert.equal((await invoke(handler, { address: '192.0.2.3' })).status, 200);
  assert.equal((await invoke(handler, { address: '192.0.2.3' })).status, 429);
  time = 61000;
  assert.equal((await invoke(handler, { address: '192.0.2.3' })).status, 200);
  time = 500;
  assert.equal((await invoke(handler, { address: '192.0.2.4' })).status, 200);
});

test('MCP rejects an exhausted client without blocking another client', async () => {
  const handler = mcp.createHandler({ limit: createLimiter({ limit: 1, vercel: false }) });
  const message = { jsonrpc: '2.0', id: 1, method: 'tools/list' };
  assert.equal((await rpc(handler, message)).status, 200);
  assert.equal((await rpc(handler, message)).status, 429);
  const other = await rpc(handler, message, { address: '192.0.2.2' });
  assert.equal(other.status, 200); assert.equal(other.json.result.tools.length, 2);
});

test('Accept specificity, explicit rejection and invalid quality values', () => {
  assert.equal(quality('application/json;q=0, */*', 'application/json'), 0);
  for (const value of ['garbage', '1.1', '-1', '0.5bad']) assert.equal(quality(`application/json;q=${value}`, 'application/json'), 0);
  assert.equal(quality('application/*;q=0.3, */*;q=1', 'application/json'), 0.3);
});

test('MCP lifecycle, tool schemas, searches and original Markdown work', async () => {
  const handler = mcp.createHandler();
  const init = await rpc(handler, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2099-01-01', capabilities: {}, clientInfo: { name: 'contract-test', version: '1' } } });
  assert.equal(init.json.result.protocolVersion, '2025-11-25'); assert.deepEqual(init.json.result.capabilities, { tools: { listChanged: false } });
  assert.equal(init.headers['mcp-session-id'], undefined);
  const notification = await rpc(handler, { jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(notification.status, 202); assert.equal(notification.body, '');
  const tools = await rpc(handler, { jsonrpc: '2.0', id: 'list', method: 'tools/list' }); assert.equal(tools.json.result.tools.length, 2);
  for (const tool of tools.json.result.tools) { assert.equal(tool.inputSchema.type, 'object'); assert.equal(tool.outputSchema.type, 'object'); assert.equal(tool.annotations.readOnlyHint, true); }
  const result = await rpc(handler, { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'search_curriculum', arguments: { q: 'attention', limit: 1 } } });
  assert.equal(result.json.result.structuredContent.items.length, 1);
  const read = await rpc(handler, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_resource', arguments: { path: result.json.result.structuredContent.items[0].path } } });
  assert.ok(read.json.result.structuredContent.markdown.startsWith('#'));
  assert.deepEqual(JSON.parse(read.json.result.content[0].text), read.json.result.structuredContent);
});

test('MCP rejects malformed requests, unsafe origins, unsupported transport and invalid arguments', async () => {
  const handler = mcp.createHandler();
  for (const method of ['GET', 'HEAD', 'DELETE']) assert.equal((await invoke(handler, { method })).status, 405);
  assert.equal((await rpc(handler, '{}', { accept: 'application/json' })).status, 406);
  assert.equal((await rpc(handler, '{}', { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await rpc(handler, '{}', { headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await rpc(handler, '{}', { headers: { 'content-type': 'application/json', 'mcp-protocol-version': 'bad' } })).json.error.code, -32600);
  const badVersion = await rpc(handler, { jsonrpc: '2.0', id: 1, method: 'ping' }, { headers: { 'content-type': 'application/json', 'mcp-protocol-version': 'bad' } }); assert.equal(badVersion.json.code, 'unsupported_protocol_version');
  assert.equal((await rpc(handler, '{')).json.error.code, -32700);
  assert.equal((await rpc(handler, ' '.repeat(65537))).status, 413);
  for (const body of [[], null, {}, { jsonrpc: '2.0', id: null, method: 'ping' }, { jsonrpc: '2.0', id: 1, method: 'ping', params: [] }]) assert.equal((await rpc(handler, body)).json.error.code, -32600);
  const missing = await rpc(handler, { jsonrpc: '2.0', id: 1, method: 'unknown' }); assert.equal(missing.json.error.code, -32601);
  for (const params of [{ name: 'unknown' }, { name: 'search_curriculum', arguments: null }, { name: 'search_curriculum', arguments: { limit: '1' } }, { name: 'read_resource', arguments: {} }, { name: 'read_resource', arguments: { path: 'x', extra: true } }]) assert.equal((await rpc(handler, { jsonrpc: '2.0', id: 2, method: 'tools/call', params })).json.error.code, -32602);
  const absent = await rpc(handler, { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'read_resource', arguments: { path: 'missing' } } }); assert.equal(absent.json.result.isError, true);
});


test('resource and MCP read lesson translations only for allowlisted languages', async () => {
  const entry = { path: 'phases/01-a/01-x', kind: 'lesson', title: 'X', description: 'X lesson', url: 'https://aiengineeringfromscratch.com/learn/a/x', sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/phases/01-a/01-x/docs/en.md', translations: ['hi'], markdown: '# X\n' };
  const read = path => (path === entry.path ? entry : null);
  const fetched = [];
  const readTranslation = (lang, lessonPath) => { fetched.push(`${lang}:${lessonPath}`); return Promise.resolve(lang === 'hi' ? '# एक्स\n' : null); };
  const translated = await readTranslatedResource(entry.path, 'hi', { read, readTranslation });
  assert.deepEqual(translated, { ...entry, lang: 'hi', url: entry.url + '?lang=hi', sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/translations/i18n/hi/phases/01-a/01-x/docs/hi.md', markdown: '# एक्स\n' });
  assert.equal(await readTranslatedResource(entry.path, 'en', { read, readTranslation }), entry);
  assert.equal(await readTranslatedResource(entry.path, 'ar', { read, readTranslation }), null);
  assert.equal(await readTranslatedResource('missing', 'hi', { read, readTranslation }), null);
  for (const lang of ['de', '../hi', 'hi/../ar', 'https://example.com/', '', 'HI', ['hi']]) {
    await assert.rejects(readTranslatedResource(entry.path, lang, { read, readTranslation }), InputError);
  }
  assert.deepEqual(fetched, [`hi:${entry.path}`]);
  await assert.rejects(readTranslatedResource(entry.path, 'hi', { read, readTranslation: () => Promise.resolve(null) }), /translation-unavailable/);

  const withReader = reader => (path, lang, options) => readTranslatedResource(path, lang, { ...options, readTranslation: reader });
  const handler = resource.createHandler({ read, readTranslated: withReader(readTranslation) });
  const ok = await invoke(handler, { query: { path: entry.path, lang: 'hi' } });
  assert.equal(ok.status, 200); assert.equal(ok.json.lang, 'hi'); assert.equal(ok.json.markdown, '# एक्स\n');
  for (const query of [{ path: entry.path, lang: 'xx' }, { path: entry.path, lang: ['hi', 'ar'] }, { path: entry.path, lang: 'hi', extra: '1' }]) assert.equal((await invoke(handler, { query })).status, 400);
  const absent = await invoke(handler, { query: { path: entry.path, lang: 'ar' } }); assert.equal(absent.status, 404); assert.match(absent.json.hint, /translations/);
  const down = resource.createHandler({ read, readTranslated: withReader(() => Promise.resolve(null)) });
  assert.equal((await invoke(down, { query: { path: entry.path, lang: 'hi' } })).status, 503);

  const server = mcp.createHandler({ read, readTranslated: withReader(readTranslation) });
  const call = args => rpc(server, { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'read_resource', arguments: args } });
  assert.equal((await call({ path: entry.path, lang: 'hi' })).json.result.structuredContent.lang, 'hi');
  assert.equal((await call({ path: entry.path, lang: 'xx' })).json.error.code, -32602);
  assert.equal((await call({ path: entry.path, lang: 'ar' })).json.result.isError, true);
  const tools = await rpc(server, { jsonrpc: '2.0', id: 10, method: 'tools/list' });
  const readTool = tools.json.result.tools.find(tool => tool.name === 'read_resource');
  assert.deepEqual(readTool.inputSchema.properties.lang.enum, ['en', ...TRANSLATION_LANGUAGES]);
});

module.exports = { invoke };

test('errors and JSON follow Accept quality values', () => {
  for (const [accept, type] of [
    ['text/html', 'text/html'], ['*/*', 'text/html'], [undefined, 'text/html'], ['text/html,application/xhtml+xml,*/*;q=0.8', 'text/html'],
    ['text/markdown', 'text/markdown'], ['text/markdown, text/html', 'text/markdown'], ['text/html, text/markdown;q=0.5', 'text/html'],
    ['application/json', 'application/problem+json'], ['application/problem+json', 'application/problem+json'],
    ['text/html;q=0.5, application/json', 'application/problem+json'], ['application/json;q=0.5, text/html', 'text/html'], ['image/png', 'application/problem+json'],
  ]) assert.equal(errorRepresentation(accept), type, accept);
  for (const accept of ['application/json', 'text/html;q=0.5, application/json', 'application/*']) assert.equal(prefersJson(accept), true, accept);
  for (const accept of ['*/*', undefined, 'text/html, application/json', 'text/*;q=0, */*', 'application/json;q=0', 'text/markdown, application/json;q=0.9']) assert.equal(prefersJson(accept), false, accept);
});

test('the API index lists documented endpoints with live quota headers', async () => {
  const handler = apiIndex.createHandler({ limit: createLimiter({ limit: 2, vercel: false }) });
  const get = await invoke(handler);
  assert.equal(get.status, 200);
  assert.equal(get.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(get.headers['cache-control'], 'private, max-age=300');
  assert.equal(get.headers['x-api-version'], '1');
  assert.equal(get.headers['ratelimit-policy'], '"client-instance";q=2;w=60');
  assert.match(get.headers.ratelimit, /^"client-instance";r=1;t=\d+$/);
  const operations = new Set(Object.values(spec.paths).flatMap(item => Object.values(item).map(operation => operation.operationId)));
  for (const endpoint of get.json.endpoints) assert.ok(operations.has(endpoint.operationId), endpoint.operationId);
  const schema = spec.paths['/api/v1'].get.responses['200'].content['application/json'].schema;
  assert.deepEqual(Object.keys(get.json).sort(), [...schema.required].sort());
  const head = await invoke(handler, { method: 'HEAD' });
  assert.equal(head.status, 200); assert.equal(head.body, '');
  const blocked = await invoke(handler);
  assert.equal(blocked.status, 429); assert.equal(blocked.json.code, 'rate_limit_exceeded');
  assert.match(blocked.headers['retry-after'], /^\d+$/); assert.match(blocked.headers.ratelimit, /r=0;/);
  const post = await invoke(apiIndex.createHandler(), { method: 'POST' });
  assert.equal(post.status, 405); assert.equal(post.headers.allow, 'GET, HEAD'); assert.equal(post.json.code, 'method_not_allowed');
  const html = await invoke(apiIndex.createHandler(), { accept: 'text/html' });
  assert.equal(html.status, 406); assert.equal(html.headers['content-type'], 'application/problem+json; charset=utf-8');
});

test('unknown pages keep a real 404 in HTML, Markdown, or problem details', async () => {
  const query = {};
  const html = await invoke(pageNotFound, { accept: 'text/html,application/xhtml+xml,*/*;q=0.8', query });
  assert.equal(html.status, 404);
  assert.equal(html.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(html.body, fs.readFileSync(path.join(__dirname, '../site/404.html'), 'utf8'));
  const markdown = await invoke(pageNotFound, { accept: 'text/markdown', query });
  assert.equal(markdown.status, 404);
  assert.equal(markdown.headers['content-type'], 'text/markdown; charset=utf-8');
  assert.equal(markdown.headers.vary, 'Accept, Accept-Encoding');
  assert.equal(markdown.headers['cache-control'], 'no-store');
  assert.match(markdown.body, /^# Page not found\n\nThis path does not exist/);
  assert.match(markdown.body, /\]\(\/llms\.txt\)/); assert.match(markdown.body, /\]\(\/sitemap\.xml\)/);
  const json = await invoke(pageNotFound, { query });
  assert.equal(json.status, 404);
  assert.equal(json.headers['content-type'], 'application/problem+json; charset=utf-8');
  assert.deepEqual(Object.keys(json.json).sort(), [...spec.components.schemas.Problem.required].sort());
  assert.equal(json.json.code, 'resource_not_found'); assert.match(json.json.hint, /llms\.txt/);
  const head = await invoke(pageNotFound, { method: 'HEAD', accept: 'text/markdown', query });
  assert.equal(head.status, 404); assert.equal(head.body, '');
});

test('unknown API paths always count against the quota, whatever the query says', async () => {
  let remaining = Infinity;
  for (const query of [{}, { page: '1' }, { api: '0' }, { api: ['0', '1'] }]) {
    for (const accept of ['text/markdown', 'text/html', 'application/json']) {
      const api = await invoke(notFound, { accept, query });
      assert.equal(api.status, 404);
      assert.equal(api.headers['content-type'], 'application/problem+json; charset=utf-8');
      assert.equal(api.headers['x-api-version'], '1');
      assert.equal(api.headers['ratelimit-policy'], '"client-instance";q=120;w=60');
      const left = Number(api.headers.ratelimit.match(/;r=(\d+);/)[1]);
      assert.ok(left < remaining, JSON.stringify(query));
      remaining = left;
      assert.match(api.json.hint, /\/api\/v1/);
    }
  }
});
