'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { buildCompare } = require('./build-compare.js');

test('the coding-tool lab guides appear in the HTML and Markdown how-to indexes', () => {
  const { pages, files } = buildCompare({ version: false });
  const htmlIndex = pages.find(page => page.href === '/how-to').html;
  const markdownIndex = files.get('agent-pages/how-to/index.md');
  const section = /<section class="hub-section" aria-labelledby="coding-agents"><h2 id="coding-agents">AI coding tools<\/h2>([\s\S]*?)<\/section>/.exec(htmlIndex);
  assert.ok(section);
  assert.match(markdownIndex, /^## AI coding tools$/m);

  for (const tool of [
    'aider', 'claude-code', 'cline', 'codex-cli', 'continue', 'cursor',
    'devin', 'gemini-cli', 'github-copilot', 'opencode', 'windsurf', 'zed',
  ]) {
    const href = `/how-to/use-${tool}`;
    const page = pages.find(item => item.href === href);
    const markdown = files.get(`agent-pages${href}.md`);

    assert.ok(page, href);
    assert.equal(page.entry.data.group, 'coding-agents', href);
    assert.ok(section[1].includes(`href="${href}"`), href);
    assert.ok(markdownIndex.includes(`https://aiengineeringfromscratch.com${href})`), href);
    assert.match(markdown, /^## Pricing and limits$/m, href);
    assert.match(markdown, /^\| Claim checked \| Source \| Plan or version \| Date checked \| Evidence \|$/m, href);
    assert.ok(page.html.includes('test_drop_last_keeps_full_batch'), href);
    assert.ok(markdown.includes('[[0, 1], [2, 3]]'), href);
  }
});
