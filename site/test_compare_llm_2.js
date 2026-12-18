const assert = require('node:assert/strict');
const test = require('node:test');
const { buildCompare } = require('./build-compare');

const SLUGS = [
  'anthropic-api-vs-gemini-api',
  'mistral-api-vs-openai-api',
  'deepseek-api-vs-openai-api',
  'fireworks-ai-vs-together-ai',
  'cerebras-vs-groq',
  'aws-bedrock-vs-vertex-ai',
  'autogen-vs-crewai',
  'smolagents-vs-langgraph',
  'haystack-vs-llamaindex',
  'semantic-kernel-vs-langchain',
  'vercel-ai-sdk-vs-langchain-js',
  'google-adk-vs-openai-agents-sdk',
];

test('the second LLM comparison batch publishes decisions, examples and evidence', () => {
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
    const language = slug === 'vercel-ai-sdk-vs-langchain-js' ? 'javascript' : 'python';
    assert.equal(markdown.split('\n').filter(line => line === '```' + language).length, 3, href);
    assert.match(markdown, /\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|/, href);
    assert.match(markdown, /\| \d{4}-\d{2}-\d{2} \| Documented only \|/, href);
    assert.match(markdown, /https:\/\/aiengineeringfromscratch\.com\/learn\//, href);
  }
});
