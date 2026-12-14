const assert = require('node:assert/strict');
const test = require('node:test');
const handler = require('../api/markdown.js');
const versionedHandler = require('../api/v1/markdown.js');

function request(accept, requestPath = '/', method = 'GET', serve = handler) {
  const headers = {};
  let body = '';
  const res = {
    statusCode: 200,
    setHeader(name, value) { headers[name.toLowerCase()] = value; },
    end(value) { body = value || ''; },
  };
  serve({ method, headers: { accept }, query: { path: requestPath } }, res);
  return { res, headers, body };
}

test('serves Markdown for the canonical homepage when preferred', () => {
  const result = request('text/markdown, text/html;q=0.8');
  assert.equal(result.res.statusCode, 200);
  assert.match(result.headers['content-type'], /^text\/markdown/);
  assert.equal(result.headers.vary, 'Accept, Accept-Encoding');
  assert.equal(result.headers['x-api-version'], '1');
  assert.equal(Object.keys(result.headers).some(name => /ratelimit/i.test(name)), false);
  assert.match(result.body, /^---\nagent:\n(?:  \w+: ".+"\n){5}---\n# AI Engineering from Scratch/);
});

test('keeps HTML when HTML has the higher quality value', () => {
  const result = request('text/html, text/markdown;q=0.5');
  assert.equal(result.res.statusCode, 200);
  assert.match(result.headers['content-type'], /^text\/html/);
  assert.match(result.body, /<html/i);
});

test('returns 406 when the client rejects both supported types', () => {
  const result = request('image/png');
  assert.equal(result.res.statusCode, 406);
  assert.match(result.body, /Not Acceptable/);
  assert.equal(result.headers['content-type'], 'application/problem+json; charset=utf-8');
  assert.deepEqual(JSON.parse(result.body), {
    type: 'about:blank', title: 'Not Acceptable', status: 406,
    code: 'representation_not_supported', detail: 'Request text/html, text/markdown, or application/json.',
    hint: 'See /docs and /openapi.json for supported requests.',
  });
  assert.equal(result.headers['cache-control'], 'no-store');
});

test('returns an agent-readable 404 for an unknown negotiated route', () => {
  const result = request('text/markdown', '/does-not-exist');
  assert.equal(result.res.statusCode, 404);
  assert.match(result.headers['content-type'], /^text\/markdown/);
  assert.match(result.body, /llms\.txt/);
});

test('versioned API keeps the same success and error contract', () => {
  assert.equal(versionedHandler, handler);
  for (const [accept, route] of [
    ['text/markdown', '/'], ['text/html', '/about'],
    ['application/json', '/'], ['application/json', '/missing'],
  ]) {
    const legacy = request(accept, route);
    const versioned = request(accept, route, 'GET', versionedHandler);
    assert.equal(versioned.res.statusCode, legacy.res.statusCode);
    assert.deepEqual(versioned.headers, legacy.headers);
    assert.equal(versioned.body, legacy.body);
  }
});

test('unknown paths preserve HTML and Markdown recovery and offer typed API errors', () => {
  for (const route of ['/missing', 'toString', 'constructor', '__proto__', '/../../README.md']) {
    const html = request('text/html', route);
    assert.equal(html.res.statusCode, 404);
    assert.match(html.headers['content-type'], /^text\/html/);
    assert.match(html.body, /sitemap\.xml/);
    const markdown = request('text/markdown', route);
    assert.equal(markdown.res.statusCode, 404);
    assert.match(markdown.body, /\[curriculum index\]\(\/llms\.txt\)/);
    const json = request('application/json', route);
    assert.equal(json.res.statusCode, 404);
    assert.match(json.headers['content-type'], /^application\/problem\+json/);
    assert.equal(JSON.parse(json.body).status, 404);
    assert.equal(JSON.parse(json.body).code, 'resource_not_found');
  }
});

test('explicit rejections take precedence over wildcard preferences', () => {
  for (const accept of ['text/html;q=0, text/markdown;q=0', '*/*;q=0', 'text/*;q=0, */*;q=1']) {
    assert.equal(request(accept).res.statusCode, 406, accept);
  }
  assert.match(request('text/markdown;q=0, */*').headers['content-type'], /^text\/html/);
  assert.match(request('text/html;q=0, text/*').headers['content-type'], /^text\/markdown/);
  assert.match(request('text/*;q=0.2, */*;q=1, text/html;q=0.5').headers['content-type'], /^text\/html/);
  assert.match(request(undefined).headers['content-type'], /^text\/html/);
  assert.match(request('*/*').headers['content-type'], /^text\/html/);
});

test('GET and HEAD return identical metadata with no HEAD body', () => {
  for (const [accept, route] of [
    ['text/html', '/'], ['text/markdown', '/'], ['text/html', '/missing'],
    ['text/markdown', '/missing'], ['application/json', '/missing'], ['application/json', '/'],
  ]) {
    const get = request(accept, route);
    const head = request(accept, route, 'HEAD');
    assert.equal(head.res.statusCode, get.res.statusCode);
    assert.deepEqual(head.headers, get.headers);
    assert.equal(head.body, '');
  }
});

test('public resource API only permits reads', () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
    const result = request('text/markdown', '/', method);
    assert.equal(result.res.statusCode, 405);
    assert.equal(result.headers.allow, 'GET, HEAD');
    assert.equal(JSON.parse(result.body).code, 'method_not_allowed');
  }
});

test('returns the page Markdown as JSON when JSON is preferred', () => {
  const json = request('application/json', '/about');
  assert.equal(json.res.statusCode, 200);
  assert.equal(json.headers['content-type'], 'application/json; charset=utf-8');
  assert.equal(json.headers.vary, 'Accept, Accept-Encoding');
  const body = JSON.parse(json.body);
  assert.deepEqual(Object.keys(body).sort(), ['markdown', 'path', 'url']);
  assert.equal(body.url, 'https://aiengineeringfromscratch.com/about');
  assert.equal(body.markdown, request('text/markdown', '/about').body);
});

test('the deployed routes negotiate the homepage and unknown paths with Vary', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { once } = require('node:events');
  const { createServer } = require('./serve-agent-site');
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = (route, accept) => fetch(base + route, { headers: { accept } });
  try {
    const markdown = await get('/', 'text/markdown');
    assert.equal(markdown.status, 200);
    assert.equal(markdown.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.equal(markdown.headers.get('vary'), 'Accept, Accept-Encoding');
    assert.match(await markdown.text(), /# AI Engineering from Scratch/);
    for (const accept of ['text/html', 'text/html,application/xhtml+xml,*/*;q=0.8', 'text/html, text/markdown;q=0.5']) {
      const html = await get('/', accept);
      assert.equal(html.status, 200, accept);
      assert.match(html.headers.get('content-type'), /^text\/html/, accept);
      assert.match(html.headers.get('vary'), /\bAccept\b/, accept);
      assert.equal(await html.text(), fs.readFileSync(path.join(__dirname, '../site/index.html'), 'utf8'), accept);
    }
    for (const route of ['/practice', '/interviews', '/cheatsheets']) {
      const page = await get(route, 'text/markdown');
      assert.equal(page.headers.get('vary'), 'Accept, Accept-Encoding', route);
      assert.match(page.headers.get('content-type'), /^text\/markdown/, route);
    }
    const missing = '/__agent-404-probe';
    const missingMarkdown = await get(missing, 'text/markdown');
    assert.equal(missingMarkdown.status, 404);
    assert.equal(missingMarkdown.headers.get('content-type'), 'text/markdown; charset=utf-8');
    assert.match(await missingMarkdown.text(), /\(\/llms\.txt\)[\s\S]*\(\/sitemap\.xml\)/);
    const missingHtml = await get(missing, 'text/html');
    assert.equal(missingHtml.status, 404);
    assert.equal(await missingHtml.text(), fs.readFileSync(path.join(__dirname, '../site/404.html'), 'utf8'));
    const missingJson = await get(missing, 'application/json');
    assert.equal(missingJson.status, 404);
    assert.equal(missingJson.headers.get('content-type'), 'application/problem+json; charset=utf-8');
    assert.equal((await missingJson.json()).code, 'resource_not_found');
    for (const route of ['/projects/no-such-project', '/glossary/no-such-term']) {
      const unknownMarkdown = await get(route, 'text/markdown');
      assert.equal(unknownMarkdown.status, 404, route);
      assert.equal(unknownMarkdown.headers.get('content-type'), 'text/markdown; charset=utf-8', route);
      assert.match(await unknownMarkdown.text(), /^# Page not found/, route);
      const unknownJson = await get(route, 'application/json');
      assert.equal(unknownJson.status, 404, route);
      assert.equal((await unknownJson.json()).code, 'resource_not_found', route);
      const unknownHtml = await get(route, 'text/html');
      assert.equal(unknownHtml.status, 404, route);
      assert.equal(await unknownHtml.text(), fs.readFileSync(path.join(__dirname, '../site/404.html'), 'utf8'), route);
    }
    for (const route of ['/resources/old-bookmark', '/learn/setup-and-tooling/missing-lesson', '/certification?id=missing-path']) {
      const response = await get(route, 'text/html');
      assert.equal(response.status, 404, route);
      const html = await response.text();
      assert.match(html, /<meta name="viewport"[^>]*width=device-width/, route);
      assert.match(html, /<link [^>]*href="\/style\.css[?"]/, route);
      assert.match(html, /<a [^>]*href="\/catalog"/, route);
      if (route.startsWith('/certification')) assert.match(html, /<a [^>]*href="\/certifications"/);
    }
    const apiBypass = await get('/api/nope?page=1&api=0', 'text/markdown');
    assert.equal(apiBypass.status, 404);
    assert.equal(apiBypass.headers.get('content-type'), 'application/problem+json; charset=utf-8');
    assert.match(apiBypass.headers.get('ratelimit'), /^"client-instance";r=\d+;t=\d+$/);
    const index = await get('/api', 'application/json');
    assert.equal(index.status, 200);
    assert.equal((await index.json()).openapi, 'https://aiengineeringfromscratch.com/openapi.json');
    assert.match(index.headers.get('ratelimit'), /^"client-instance";r=\d+;t=\d+$/);
    assert.match((await get('/api', 'text/html')).headers.get('content-type'), /^text\/html/);
  } finally {
    server.close();
  }
});
