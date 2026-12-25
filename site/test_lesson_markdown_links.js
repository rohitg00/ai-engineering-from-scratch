const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { parseMd } = require('./lesson-markdown.js');

function renderInline(markdown) {
  const html = parseMd(markdown);
  assert.match(html, /^<p>.*<\/p>$/);
  return html.slice(3, -4);
}

test('inline links keep balanced parentheses in URL destinations', () => {
  const html = renderInline(
    '[Goal-Directed Requirements Acquisition](https://doi.org/10.1016/0167-6423(93)90021-G)'
  );

  assert.match(html, /href="https:\/\/doi\.org\/10\.1016\/0167-6423\(93\)90021-G"/);
  assert.match(html, />Goal-Directed Requirements Acquisition<\/a>$/);
  assert.doesNotMatch(html, /90021-G<\/a>/);
});

test('ordinary inline links still render as external links', () => {
  const html = renderInline('[Example](https://example.com/path)');

  assert.equal(
    html,
    '<a href="https://example.com/path" target="_blank" rel="noopener">Example</a>'
  );
});

test('SAP-C03 worksheet links render and target each lesson artifact', () => {
  const lessons = path.join(__dirname, '../certifications/aws/lessons');
  const route = fs.readdirSync(lessons).filter(slug => /^1(?:5\d|6[0-7])-/.test(slug));
  assert.equal(route.length, 18);
  for (const slug of route) {
    const doc = fs.readFileSync(path.join(lessons, slug, 'docs/en.md'), 'utf8');
    const url = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/'
      + 'certifications/aws/lessons/' + slug + '/outputs/review-sheet.md';
    assert.ok(parseMd(doc).includes('href="' + url + '"'), slug);
    assert.ok(fs.existsSync(path.join(lessons, slug, 'outputs/review-sheet.md')), slug);
  }
});

test('a closing bracket in preceding text does not become part of the link label', () => {
  const html = renderInline('[draft] See [Example](https://example.com)');

  assert.equal(
    html,
    '[draft] See <a href="https://example.com" target="_blank" rel="noopener">Example</a>'
  );
});

test('escaped parentheses in a destination are unescaped in the rendered URL', () => {
  const html = renderInline('[Example](https://example.com/foo\\(bar\\))');

  assert.equal(
    html,
    '<a href="https://example.com/foo(bar)" target="_blank" rel="noopener">Example</a>'
  );
});

test('an escaped closing bracket stays inside the link label', () => {
  const html = renderInline('[a\\]b](https://example.com)');

  assert.equal(
    html,
    '<a href="https://example.com" target="_blank" rel="noopener">a]b</a>'
  );
});

test('an escaped opening bracket does not start an inline link', () => {
  const html = renderInline('\\[Example](https://example.com)');

  assert.equal(html, '[Example](https://example.com)');
});

test('lesson details accept both colon placements and stop at the first section', () => {
  const html = parseMd([
    '# Test lesson', '', '> Motto', '', '**Type:** Build', '**Languages**: Python, Go',
    '**Time:** ~25 minutes', '', '## The Problem', '', '**Input:** a vector'
  ].join('\n'));
  assert.equal((html.match(/class="lesson-meta-tag"/g) || []).length, 3);
  assert.match(html, /<strong>Type:<\/strong> Build/);
  assert.match(html, /<strong>Languages:<\/strong> Python, Go/);
  assert.match(html, /<p[^>]*><strong>Input:<\/strong> a vector<\/p>/);
});
