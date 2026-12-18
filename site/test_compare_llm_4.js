const assert = require('node:assert/strict');
const test = require('node:test');
const { buildCompare } = require('./build-compare');

const SLUGS = [
  'anthropic-prompt-caching-vs-openai-prompt-caching',
  'cloudflare-ai-gateway-vs-litellm-proxy',
  'deepinfra-vs-together-ai',
  'gemini-api-vs-openai-api',
  'gemini-files-api-vs-inline-data',
  'letta-vs-langgraph',
  'microsoft-agent-framework-vs-langgraph',
  'mistral-api-vs-anthropic-api',
  'openai-realtime-api-vs-gemini-live-api',
  'openai-structured-outputs-vs-anthropic-tool-use',
  'portkey-vs-openrouter',
  'sambanova-vs-cerebras',
];

test('the fourth LLM comparison batch publishes decisions, examples and evidence', () => {
  const { pages, files } = buildCompare({ version: false });
  const index = pages.find(page => page.href === '/compare');
  const markdownIndex = files.get('agent-pages/compare/index.md');
  for (const slug of SLUGS) {
    const href = `/compare/${slug}`;
    const page = pages.find(candidate => candidate.href === href);
    assert.ok(page, href);
    assert.equal(page.entry.data.group, 'concepts', href);
    assert.ok(index.html.includes(`href="${href}"`), href);
    assert.ok(markdownIndex.includes(`https://aiengineeringfromscratch.com${href}`), href);
    const markdown = files.get(`agent-pages/compare/${slug}.md`);
    assert.match(page.html, /<p class="hub-lede">Choose .+ Switching probably isn/, href);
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
    assert.equal((page.html.match(/<pre\b/g) || []).length, 3, href);
    assert.equal(markdown.split('\n').filter(line => line === '```python').length, 3, href);
    assert.match(markdown, /\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|/, href);
    assert.match(markdown, /\| \d{4}-\d{2}-\d{2} \| Documented only \|/, href);
    assert.match(markdown, /https:\/\/aiengineeringfromscratch\.com\/learn\//, href);
  }
});
