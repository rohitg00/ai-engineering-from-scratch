const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const SOURCE = fs.readFileSync(path.join(__dirname, 'webmcp.js'), 'utf8');
const ORIGIN = 'https://aiengineeringfromscratch.com';
const TOOL_NAME = /^[A-Za-z0-9_.-]{1,128}$/;
const SCHEMA_TYPES = new Set(['object', 'string', 'integer', 'number', 'boolean', 'array', 'null']);
const SCHEMA_KEYWORDS = new Set(['type', 'properties', 'required', 'additionalProperties', 'description', 'default', 'enum', 'minLength', 'maxLength', 'minimum', 'maximum', 'items']);
const PHASES = [
  { id: 0, name: 'Setup & Tooling', desc: 'Get ready.', lessons: [
    { name: 'Dev Environment', url: 'https://github.com/x/y/tree/main/phases/00-setup-and-tooling/01-dev-environment/', summary: 'Tools.' },
  ] },
  { id: 1, name: 'Math Foundations', desc: 'Math.', lessons: [] },
];

function fakeContext({ reject = false } = {}) {
  const tools = [];
  return {
    tools,
    registerTool(tool) {
      if (!TOOL_NAME.test(tool.name)) return Promise.reject(new Error(`invalid name ${tool.name}`));
      if (!tool.description) return Promise.reject(new Error('empty description'));
      if (typeof tool.execute !== 'function') throw new TypeError('execute is required');
      JSON.stringify(tool.inputSchema);
      tools.push(tool);
      return reject ? Promise.reject(new Error('InvalidStateError')) : Promise.resolve();
    },
  };
}

function load({ documentContext, navigatorContext, phases, responses = {} } = {}) {
  const requests = [];
  const assigned = [];
  const sandbox = {
    URL,
    Promise,
    document: documentContext ? { modelContext: documentContext } : {},
    navigator: navigatorContext ? { modelContext: navigatorContext } : {},
    location: { origin: ORIGIN, assign: href => assigned.push(href) },
    fetch: async (href, init) => {
      requests.push({ href, init });
      const url = new URL(href);
      const [status, body] = responses[url.pathname] || [200, {}];
      return { ok: status < 400, status, json: async () => body };
    },
  };
  if (phases) sandbox.PHASES = phases;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SOURCE, sandbox, { filename: 'webmcp.js' });
  return { requests, assigned };
}

function checkSchema(schema, where) {
  assert.equal(typeof schema, 'object', where);
  for (const key of Object.keys(schema)) assert.ok(SCHEMA_KEYWORDS.has(key), `${where} uses ${key}`);
  assert.ok(SCHEMA_TYPES.has(schema.type), `${where} type ${schema.type}`);
  if (schema.type === 'object') {
    const properties = schema.properties || {};
    for (const name of schema.required || []) assert.ok(name in properties, `${where} requires missing ${name}`);
    for (const [name, child] of Object.entries(properties)) checkSchema(child, `${where}.${name}`);
  }
  if ('default' in schema) {
    if (schema.enum) assert.ok(schema.enum.includes(schema.default), `${where} default not in enum`);
    if (schema.type === 'integer') {
      assert.ok(Number.isInteger(schema.default), where);
      assert.ok(schema.default >= (schema.minimum ?? -Infinity) && schema.default <= (schema.maximum ?? Infinity), `${where} default out of range`);
    }
    if (schema.type === 'string') assert.equal(typeof schema.default, 'string', where);
  }
  if ('minimum' in schema && 'maximum' in schema) assert.ok(schema.minimum <= schema.maximum, where);
  if ('minLength' in schema && 'maxLength' in schema) assert.ok(schema.minLength <= schema.maxLength, where);
}

test('without a model context the script registers nothing, fetches nothing, and does not throw', () => {
  const { requests, assigned } = load({ phases: PHASES });
  assert.deepEqual(requests, []);
  assert.deepEqual(assigned, []);
});

test('document.modelContext receives read-only tools with valid names and JSON schemas', () => {
  const context = fakeContext();
  const { requests } = load({ documentContext: context });
  const names = context.tools.map(tool => tool.name);
  assert.deepEqual(names, ['search_course', 'list_course_catalog', 'read_lesson_markdown', 'open_course_page']);
  for (const tool of context.tools) {
    assert.match(tool.name, TOOL_NAME);
    assert.ok(tool.title && tool.description.length > 40, tool.name);
    assert.equal(tool.annotations.readOnlyHint, tool.name !== 'open_course_page', tool.name);
    assert.notEqual(tool.annotations.consequentialHint, true, tool.name);
    assert.equal(tool.inputSchema.type, 'object', tool.name);
    assert.equal(tool.inputSchema.additionalProperties, false, tool.name);
    checkSchema(JSON.parse(JSON.stringify(tool.inputSchema)), tool.name);
  }
  assert.deepEqual(requests, []);
});

test('the early-preview navigator.modelContext is used when document.modelContext is absent', () => {
  const context = fakeContext();
  load({ navigatorContext: context, phases: PHASES });
  assert.equal(context.tools.length, 5);
  assert.equal(context.tools[4].name, 'list_phases');
});

test('a rejected registration is contained', async () => {
  const context = fakeContext({ reject: true });
  load({ documentContext: context });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.tools.length, 4);
});

test('tools call only same-origin endpoints and return JSON', async () => {
  const context = fakeContext();
  const resource = { path: 'phases/00-setup-and-tooling/01-dev-environment', kind: 'lesson', title: 'Dev Environment', description: 'd', url: `${ORIGIN}/learn/setup-and-tooling/dev-environment`, sourceUrl: 's', markdown: '# Dev Environment' };
  const { requests, assigned } = load({ documentContext: context, phases: PHASES, responses: {
    '/.well-known/search': [200, { query: 'attention', results: [] }],
    '/api/v1/catalog': [200, { items: [], total: 0, offset: 0, limit: 5, nextOffset: null }],
    '/api/v1/resource': [200, resource],
  } });
  const tool = name => context.tools.find(entry => entry.name === name);
  const signal = new AbortController().signal;

  assert.deepEqual(await tool('search_course').execute({ query: 'attention', limit: 3 }, { signal }), { query: 'attention', results: [] });
  assert.equal(requests[0].href, `${ORIGIN}/.well-known/search?q=attention&limit=3`);
  assert.equal(requests[0].init.headers.Accept, 'application/json');
  assert.equal(requests[0].init.signal, signal);

  await tool('list_course_catalog').execute({ query: 'rag', kind: 'lesson', limit: 5 });
  assert.equal(requests[1].href, `${ORIGIN}/api/v1/catalog?q=rag&kind=lesson&limit=5`);
  await tool('list_course_catalog').execute({});
  assert.equal(requests[2].href, `${ORIGIN}/api/v1/catalog`);

  const read = await tool('read_lesson_markdown').execute({ path: resource.path });
  assert.equal(requests[3].href, `${ORIGIN}/api/v1/resource?path=phases%2F00-setup-and-tooling%2F01-dev-environment`);
  assert.deepEqual(JSON.parse(JSON.stringify(read)), { path: resource.path, title: 'Dev Environment', url: resource.url, markdown: '# Dev Environment' });

  assert.deepEqual(JSON.parse(JSON.stringify(await tool('list_phases').execute({}))), { phases: [
    { phase: 0, name: 'Setup & Tooling', description: 'Get ready.', lessons: 1 },
    { phase: 1, name: 'Math Foundations', description: 'Math.', lessons: 0 },
  ] });
  const phase = await tool('list_phases').execute({ phase: 0 });
  assert.equal(phase.lessons[0].path, 'phases/00-setup-and-tooling/01-dev-environment');
  await assert.rejects(tool('list_phases').execute({ phase: 42 }));

  assert.deepEqual(JSON.parse(JSON.stringify(await tool('open_course_page').execute({ url: '/learn/setup-and-tooling/dev-environment' }))), { opened: `${ORIGIN}/learn/setup-and-tooling/dev-environment` });
  assert.deepEqual(assigned, [`${ORIGIN}/learn/setup-and-tooling/dev-environment`]);
  assert.throws(() => tool('open_course_page').execute({ url: 'https://example.com/' }), /Only pages on/);
  assert.throws(() => tool('open_course_page').execute({ url: '//example.com/x' }), /Only pages on/);
  assert.equal(assigned.length, 1);
  assert.ok(requests.every(request => request.href.startsWith(`${ORIGIN}/`)));
});

test('an API error rejects with the problem detail', async () => {
  const context = fakeContext();
  load({ documentContext: context, responses: { '/api/v1/resource': [404, { title: 'Not Found', detail: 'No resource has that path.' }] } });
  await assert.rejects(context.tools.find(tool => tool.name === 'read_lesson_markdown').execute({ path: 'nope' }), /No resource has that path/);
});

test('the module export exposes the same tools without registering', () => {
  const api = require('./webmcp');
  assert.equal(typeof api.register, 'function');
  assert.deepEqual(api.register({ document: {}, navigator: {} }), []);
  const context = fakeContext();
  assert.deepEqual(api.register({ document: { modelContext: context }, location: { origin: ORIGIN } }), ['search_course', 'list_course_catalog', 'read_lesson_markdown', 'open_course_page']);
});
