const assert = require('node:assert/strict');
const test = require('node:test');
const { buildCompare } = require('./build-compare');

const SLUGS = [
  'openai-api-vs-anthropic-api',
  'openai-api-vs-azure-openai',
  'anthropic-api-vs-amazon-bedrock',
  'gemini-api-vs-vertex-ai',
  'openrouter-vs-direct-provider-apis',
  'litellm-vs-openrouter',
  'groq-vs-together-ai',
  'langchain-vs-llamaindex',
  'crewai-vs-langgraph',
  'openai-agents-sdk-vs-claude-agent-sdk',
  'dspy-vs-langchain',
  'pydantic-ai-vs-langchain',
];

test('API and framework comparisons publish verdicts, examples and evidence', () => {
  const { pages, files } = buildCompare({ version: false });
  const index = pages.find(page => page.href === '/compare');
  const markdownIndex = files.get('agent-pages/compare/index.md');
  for (const slug of SLUGS) {
    const href = `/compare/${slug}`;
    const page = pages.find(page => page.href === href);
    assert.ok(page, href);
    assert.equal(page.entry.data.group, 'concepts', href);
    assert.ok(index.html.includes(`href="${href}"`), href);
    assert.ok(markdownIndex.includes(`https://aiengineeringfromscratch.com${href}`), href);
    const markdown = files.get(`agent-pages/compare/${slug}.md`);
    assert.ok(markdown, href);
    assert.match(page.html, /<p class="hub-lede">Choose .+ if .+\. Choose .+ if .+\. Switching probably isn/, href);
    assert.match(markdown, /^Choose .+ if .+\. Choose .+ if .+\. Switching probably isn/m, href);
    for (const heading of [
      'Do the same job:',
      'What changes the decision?',
      'Price for the same monthly workload',
      'What switching involves',
      'Research and verification',
    ]) {
      assert.ok(page.html.includes(heading), `${href} HTML: ${heading}`);
      assert.ok(markdown.includes(`## ${heading}`), `${href} Markdown: ${heading}`);
    }
    assert.ok((page.html.match(/<pre\b/g) || []).length >= 2, href);
    assert.ok((markdown.match(/^```python$/gm) || []).length >= 2, href);
    assert.match(markdown, /\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|/, href);
    assert.match(markdown, /\| \d{4}-\d{2}-\d{2} \| Documented only \|/, href);
    assert.match(markdown, /https:\/\/aiengineeringfromscratch\.com\/learn\//, href);
  }
});
