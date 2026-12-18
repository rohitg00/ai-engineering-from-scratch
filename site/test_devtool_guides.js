const assert = require('node:assert/strict');
const test = require('node:test');
const compare = require('./build-compare');
const code = require('./lib/code');

const DEVTOOL_GUIDES = [
  ['use-qdrant', 'retrieval'],
  ['use-pgvector', 'retrieval'],
  ['use-chroma', 'retrieval'],
  ['use-vllm', 'start'],
  ['use-sglang', 'start'],
  ['use-ollama', 'start'],
  ['use-promptfoo', 'evaluation'],
  ['use-ragas', 'evaluation'],
  ['use-langfuse', 'evaluation'],
  ['use-arize-phoenix', 'evaluation'],
  ['use-mcp-python-sdk', 'start'],
  ['use-mcp-inspector', 'evaluation'],
];

test.before(() => code.init());

test('the twelve AI infra devtool guides render in HTML, Markdown, and the how-to index', () => {
  const built = compare.buildCompare({ version: false });
  assert.deepEqual(compare.checkCompare(built), []);
  const index = built.pages.find(page => page.href === '/how-to');
  assert.ok(index);
  for (const [id, group] of DEVTOOL_GUIDES) {
    const href = `/how-to/${id}`;
    const page = built.pages.find(item => item.href === href);
    assert.ok(page, href);
    assert.equal(page.type, 'guide', href);
    assert.equal(page.entry.data.group, group, href);
    assert.ok(page.entry.data.sources.length >= 1, `${href} has official sources`);
    assert.ok(page.entry.data.faq.length >= 3, `${href} has at least three FAQs`);
    const markdown = built.files.get(`agent-pages${href}.md`);
    assert.ok(markdown, `${href} markdown output`);
    assert.match(markdown, /\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|/, href);
    assert.ok(page.html.includes('Research and verification'), `${href} HTML verification section`);
    assert.ok(index.html.includes(`href="${href}"`), `/how-to index links ${href}`);
  }
});
