const test = require('node:test');
const assert = require('node:assert/strict');
const compare = require('./build-compare');

const DEVTOOL_GUIDES_BATCH3 = [
  ['use-pinecone', 'retrieval'],
  ['use-faiss', 'retrieval'],
  ['use-docling', 'retrieval'],
  ['use-unstructured', 'retrieval'],
  ['use-e2b', 'start'],
  ['use-outlines', 'start'],
  ['use-dspy', 'start'],
  ['use-pydantic-ai', 'start'],
  ['use-unsloth', 'start'],
  ['use-inspect-ai', 'evaluation'],
  ['use-helicone', 'evaluation'],
  ['use-nemo-guardrails', 'evaluation'],
];

test('the twelve batch-3 AI infra devtool guides render in HTML, Markdown, and the how-to index', () => {
  const built = compare.buildCompare({ version: false });
  assert.deepEqual(compare.checkCompare(built), []);

  const byId = new Map(built.entries.map((entry) => [entry.id, entry]));
  const howToIndex = built.files.get('hubs/index/how-to.html');
  assert.ok(howToIndex, 'expected hubs/index/how-to.html');

  for (const [id, expectedGroup] of DEVTOOL_GUIDES_BATCH3) {
    const entry = byId.get(id);
    assert.ok(entry, `missing guide ${id}`);
    assert.equal(entry.kind.type, 'guide');
    assert.equal(entry.data.group, expectedGroup);
    assert.ok(entry.data.sources.length >= 1, `${id} should cite official sources`);
    assert.ok(entry.data.faq.length >= 3, `${id} should include FAQ entries`);

    const html = built.files.get(`hubs/how-to/${id}.html`);
    assert.ok(html, `missing HTML for ${id}`);
    assert.match(html, /Research and verification/);

    const md = built.files.get(`agent-pages/how-to/${id}.md`);
    assert.ok(md, `missing Markdown for ${id}`);
    assert.match(md, /## Sources/);

    assert.ok(
      howToIndex.includes(`href="/how-to/${id}"`),
      `how-to index should link to /how-to/${id}`,
    );
  }
});
