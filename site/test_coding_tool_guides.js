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
    'aider', 'amp', 'augment-code', 'claude-code', 'cline', 'codex-cli',
    'continue', 'crush', 'cursor', 'devin', 'factory-droid', 'gemini-cli',
    'github-copilot', 'goose', 'jetbrains-junie', 'kilo-code', 'kiro-cli',
    'opencode', 'warp', 'windsurf', 'zed', 'bolt-new', 'lovable', 'v0',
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
    if (['bolt-new', 'lovable', 'v0'].includes(tool)) {
      assert.ok(page.html.includes('Batch Explorer'), href);
      assert.match(markdown, /^\| `0,1,2,3` \| 2 \| On \| `\[\[0,1\],\[2,3\]\]` \|$/m, href);
      assert.match(markdown, /^\| `0,1` \| 0 \| Off \| A validation message/m, href);
    } else {
      assert.ok(page.html.includes('test_drop_last_keeps_full_batch'), href);
      assert.ok(markdown.includes('[[0, 1], [2, 3]]'), href);
    }
  }
});
