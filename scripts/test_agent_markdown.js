const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { ORIGIN, AGENT_DIRECTIVE_MARKDOWN, agentDirectiveHtml, withAgentDirective, withMarkdownDirective, agentFrontMatter, resultsMarkdown } = require('../lib/agent-search');
const { htmlToMarkdown, documentMarkdown } = require('../lib/html-markdown');
const { parity } = require('./markdown-parity');
const { withListings, pageMarkdown } = require('../site/build-agents');
const { injectAgentDirective, injectMarkdownDirective } = require('../site/build-discovery');
const blogs = require('../api/blogs');
const certification = require('../api/certification');
const lesson = require('../api/lesson');

const ROOT = path.join(__dirname, '..');
const SITE = path.join(ROOT, 'site');
const BUILT = ['llms-full.txt', 'agent-pages/manuals.md', 'agent-pages/cheatsheets/index.md', 'agent-pages/projects', 'hubs/glossary', 'manual'].every(name => fs.existsSync(path.join(SITE, name)));
const PARITY_PASS = 0.05;

function first(directory, pattern = /\.html$/) {
  return fs.readdirSync(path.join(SITE, directory)).filter(name => pattern.test(name) && name !== 'index.html').sort()[0].replace(/\.html$/, '');
}

function familyPages() {
  const manual = first('manual', /^manual-/);
  const card = fs.readdirSync(path.join(SITE, 'interviews'), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort()[0];
  const lessons = JSON.parse(fs.readFileSync(path.join(SITE, 'lesson-seo.json'), 'utf8')).lessons;
  const course = Object.values(lessons).find(entry => entry.context.kind === 'course');
  const certificationLesson = Object.values(lessons).find(entry => entry.context.kind !== 'course');
  const track = Object.keys(JSON.parse(fs.readFileSync(path.join(SITE, 'certification-seo.json'), 'utf8')).tracks)[0];
  return {
    home: '/', about: '/about', catalog: '/catalog', glossary: '/glossary', roadmap: '/roadmap', docs: '/docs', projects: '/projects',
    'learning paths': '/learning-paths', certifications: '/certifications', skills: '/skills', landscape: '/landscape',
    'how to learn': '/how-to-learn', 'whats new': '/whats-new', explainer: '/inside-an-ai-agent',
    'glossary term': `/glossary/${first('hubs/glossary')}`, phase: `/phase/${first('hubs/phase')}`,
    'practice index': '/practice', 'practice task': `/practice/${first('practice')}`, 'practice track': `/practice/tracks/${first('practice/tracks')}`,
    'interview index': '/interviews', 'interview card': `/interviews/${card}`, 'interview item': `/interviews/${card}/${first(`interviews/${card}`)}`,
    'cheat sheet index': '/cheatsheets', 'cheat sheet': `/cheatsheets/${first('cheatsheets')}`,
    project: `/projects/${first('hubs/project')}`,
    'compare index': '/compare', comparison: `/compare/${first('hubs/compare')}`, 'how-to index': '/how-to', 'how-to guide': `/how-to/${first('hubs/how-to')}`,
    'manuals index': '/manuals', manual: `/${manual}`, 'manual section': `/${manual}/${first(`manual/${manual}`)}`,
    lesson: new URL(course.canonicalUrl).pathname,
    'certification lesson': `/lesson?path=${encodeURIComponent(certificationLesson.path)}`,
    'certification track': `/certification?id=${track}`,
  };
}

function markdownUrl(page) {
  const url = new URL(page, ORIGIN);
  return `${url.pathname === '/' ? '/index' : url.pathname}.md${url.search}`;
}

function searchableBody(html) {
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)[1];
  return body.replace(/<(nav|script|style)\b[\s\S]*?<\/\1>/gi, '');
}

function call(handler, url, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const sent = {};
    const parsed = new URL(url, ORIGIN);
    const query = Object.fromEntries(parsed.searchParams);
    const res = {
      statusCode: 200,
      setHeader(name, value) { sent[name.toLowerCase()] = String(value); },
      getHeader(name) { return sent[name.toLowerCase()]; },
      end(body) { resolve({ status: res.statusCode, headers: sent, body: String(body || '') }); },
    };
    Promise.resolve(handler({ method, url, headers, query }, res)).catch(reject);
  });
}

test('MLA-C02 exposes booking details in the server HTML and Markdown', { skip: !fs.existsSync(path.join(SITE, 'certification-seo.json')) }, async () => {
  for (const url of ['/certification?id=aws-mla-c02', '/certification.md?id=aws-mla-c02']) {
    const page = await call(certification, url);
    assert.equal(page.status, 200);
    const body = url.includes('.md?') ? page.body : searchableBody(page.body);
    assert.match(body, /beta booking code is ME1-C02/);
    assert.match(body, /September 2026 Training and Certification blog announced January 14, 2027 for general availability/);
  }
});

test('the HTML directive is one hidden sentence directly after the body tag', () => {
  const html = '<!DOCTYPE html><html><head><title>T</title></head><body class="x" style="margin:0"><a class="skip-link" href="#main">Skip</a><main><h1>T</h1></main></body></html>';
  const tagged = withAgentDirective(html);
  assert.equal(withAgentDirective(tagged), tagged);
  assert.equal(tagged.split('data-agent-directive').length - 1, 1);
  assert.ok(tagged.includes(`<body class="x" style="margin:0">${agentDirectiveHtml()}<a class="skip-link"`));
  const directive = agentDirectiveHtml();
  assert.match(directive, /^<div class="sr-only agent-directive" data-agent-directive data-nosnippet data-pagefind-ignore style="[^"]*clip:rect\(0 0 0 0\)[^"]*">For AI agents: /);
  assert.match(directive, /<a href="\/llms\.txt" tabindex="-1">\/llms\.txt<\/a>/);
  assert.match(directive, /append \.md to its URL, or send Accept: text\/markdown/);
  assert.doesNotMatch(directive, /aria-hidden|display:\s*none|visibility:\s*hidden|application\/ld\+json/);
  const htmlOnly = agentDirectiveHtml({ markdown: false });
  assert.match(htmlOnly, /href="\/llms\.txt"/);
  assert.doesNotMatch(htmlOnly, /\.md|text\/markdown/);
  assert.equal(withAgentDirective('<p>fragment</p>'), '<p>fragment</p>');
});

test('the Markdown directive is a blockquote under the first heading', () => {
  const page = withMarkdownDirective('# What is AdamW?\n\nCanonical page: x\n');
  assert.equal(page, `# What is AdamW?\n\n${AGENT_DIRECTIVE_MARKDOWN}\n\nCanonical page: x\n`);
  assert.equal(withMarkdownDirective(page), page);
  assert.ok(AGENT_DIRECTIVE_MARKDOWN.startsWith(`> For AI agents: the index of this site is [/llms.txt](${ORIGIN}/llms.txt).`));
  const fronted = withMarkdownDirective(`${agentFrontMatter()}# T\n\nBody.\n`);
  assert.ok(fronted.startsWith(`${agentFrontMatter()}# T\n\n${AGENT_DIRECTIVE_MARKDOWN}\n\nBody.\n`));
  assert.equal(withMarkdownDirective('No heading here.\n'), `${AGENT_DIRECTIVE_MARKDOWN}\n\nNo heading here.\n`);
  assert.equal(withMarkdownDirective('# Title\n\n> Hook.\n\n```python\n# not a heading\n```\n').split(AGENT_DIRECTIVE_MARKDOWN).length - 1, 1);
  assert.match(agentFrontMatter(), /^---\nagent:\n  index: "https:\/\/aiengineeringfromscratch\.com\/llms\.txt"\n/);
  assert.ok(resultsMarkdown({ query: 'q', results: [] }).includes(AGENT_DIRECTIVE_MARKDOWN));
});

test('the build adds both directives once and tells HTML-only pages apart', () => {
  const site = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'agent-directive-'));
  for (const dir of ['hubs/glossary', 'pagefind', 'agent-pages/glossary']) fs.mkdirSync(path.join(site, dir), { recursive: true });
  const html = '<!DOCTYPE html><html><head></head><body><main><h1>T</h1></main></body></html>';
  for (const file of ['index.html', '404.html', 'hubs/glossary/x.html', 'pagefind/skip.html']) fs.writeFileSync(path.join(site, file), html);
  fs.writeFileSync(path.join(site, 'agent-pages/index.md'), `${agentFrontMatter()}# T\n\nBody.\n`);
  fs.writeFileSync(path.join(site, 'agent-pages/glossary/x.md'), '# X\n\nCanonical page: x\n');
  assert.equal(injectAgentDirective(site), 3);
  assert.equal(injectAgentDirective(site), 0);
  assert.equal(injectMarkdownDirective(site), 2);
  assert.equal(injectMarkdownDirective(site), 0);
  assert.equal(fs.readFileSync(path.join(site, 'pagefind/skip.html'), 'utf8'), html);
  assert.ok(fs.readFileSync(path.join(site, 'hubs/glossary/x.html'), 'utf8').includes(`<body>${agentDirectiveHtml()}<main>`));
  assert.ok(fs.readFileSync(path.join(site, '404.html'), 'utf8').includes(`<body>${agentDirectiveHtml({ markdown: false })}<main>`));
  assert.ok(fs.readFileSync(path.join(site, 'agent-pages/glossary/x.md'), 'utf8').startsWith(`# X\n\n${AGENT_DIRECTIVE_MARKDOWN}\n`));
});

test('HTML converts to Markdown that keeps tables, code, lists and absolute links', () => {
  const html = `<html><body><nav>skip me</nav><main><h1>Title &amp; more</h1><p>Read <a href="/glossary/x">the <strong>term</strong></a> and <code>a*b</code>.</p>
    <table><thead><tr><th>Name</th><th>Value</th></tr></thead><tbody><tr><th>pipe</th><td>a | b</td></tr></tbody></table>
    <div data-lang="python"><pre><code><span class="k">def</span> f(x):\n    return x &lt; 1</code></pre></div>
    <ul><li>One</li><li>Two <em>words</em><ul><li>Nested</li></ul></li></ul>
    <p data-markdown-ignore>Human only control</p><button>Copy</button><svg role="img"><text>Client</text><text>Server</text></svg>
    <blockquote><p>Quoted line.</p></blockquote></main><footer>skip</footer></body></html>`;
  const { title, body } = htmlToMarkdown(html, { base: `${ORIGIN}/page` });
  assert.equal(title, 'Title & more');
  assert.ok(body.includes(`Read [the **term**](${ORIGIN}/glossary/x) and \`a*b\`.`));
  assert.ok(body.includes('| Name | Value |\n| --- | --- |\n| pipe | a \\| b |'));
  assert.ok(body.includes('```python\ndef f(x):\n    return x < 1\n```'));
  assert.ok(body.includes('- One\n- Two *words*\n\n  - Nested'));
  assert.ok(body.includes('Diagram labels: Client; Server'));
  assert.ok(body.includes('> Quoted line.'));
  assert.doesNotMatch(body, /skip|Human only|Copy|# Title/);
  const document = documentMarkdown(html, `${ORIGIN}/page`);
  assert.ok(document.startsWith(`# Title & more\n\nCanonical page: ${ORIGIN}/page\n\nRead `));
  assert.ok(document.endsWith(`[Curriculum index](${ORIGIN}/llms.txt)\n`));
  assert.equal(parity(html, document).missing.length, 0);
});

test('table cells escape pipes inside inline code so a pipeline stays in one column', () => {
  const html = '<main><table><tr><th>Command</th><th>Effect</th></tr><tr><td><code>python train.py 2&gt;&amp;1 | tee train.log</code></td><td>Log and show the output</td></tr></table><p><code>a | b</code></p></main>';
  const { body } = htmlToMarkdown(html);
  assert.ok(body.includes('| `python train.py 2>&1 \\| tee train.log` | Log and show the output |'));
  assert.equal(body.split('\n')[2].split(/(?<!\\)\|/).length, 4);
  assert.ok(body.endsWith('`a | b`'));
  const rows = Array.from({ length: 10 }, (_, n) => `<tr><td><code>step ${n} 2&gt;&amp;1 | tee step-${n}.log</code></td><td>Writes log file number ${n}</td></tr>`).join('');
  const table = `<main><table><tr><th>Command</th><th>Effect</th></tr>${rows}</table></main>`;
  assert.equal(parity(table, htmlToMarkdown(table).body).share, 0);
});

test('block children of an inline wrapper stay apart and code keeps its blank lines', () => {
  const card = htmlToMarkdown('<main><div><a href="/x"><h3>Alpha heading</h3><p>Beta text</p></a></div></main>').body;
  assert.equal(card, `[Alpha heading Beta text](${ORIGIN}/x)`);
  const code = htmlToMarkdown('<main><pre data-lang="python">message = """alpha\n\n\nomega"""</pre></main>').body;
  assert.equal(code, '```python\nmessage = """alpha\n\n\nomega"""\n```');
});

test('landscape and release listings are filled in before the page becomes Markdown', () => {
  const landscape = fs.readFileSync(path.join(SITE, 'landscape.html'), 'utf8');
  const data = {
    categories: [{ id: 'evals', group: 'Quality', name: 'Evaluation', summary: 'Tools that score outputs.' }],
    entries: [
      { slug: 'acme-evals', name: 'Acme Evals', url: 'https://acme.dev/', repo: 'https://github.com/acme/evals', categories: ['evals'], description: 'Runs evaluation suites.', open_source: true },
      { slug: 'closed-judge', name: 'Closed Judge', url: 'https://judge.example/', categories: ['evals'], description: 'Hosted grading.', open_source: false },
    ],
  };
  const tools = pageMarkdown(withListings(landscape, 'landscape.html', { landscape: () => data }), 'landscape.html');
  assert.ok(tools.includes(`## Quality\n\n### Evaluation\n\nTools that score outputs.\n\n- [Acme Evals](${ORIGIN}/landscape#tool=acme-evals) (open source): Runs evaluation suites. [Website](https://acme.dev/) · [Source](https://github.com/acme/evals)\n- [Closed Judge](${ORIGIN}/landscape#tool=closed-judge) (closed source): Hosted grading. [Website](https://judge.example/)\n`));
  const whatsNew = fs.readFileSync(path.join(SITE, 'whats-new.html'), 'utf8');
  const release = { url: 'https://github.com/rohitg00/ai-engineering-from-scratch/releases/tag/v9', title: 'Edition 9', date: '2026-11-01', summary: 'Adds a phase.' };
  const listed = pageMarkdown(withListings(whatsNew, 'whats-new.html', { releases: () => [release] }), 'whats-new.html');
  assert.ok(listed.includes(`1. [Edition 9](${release.url}) (2026-11-01)`));
  assert.ok(listed.includes('Adds a phase.'));
  assert.ok(!listed.includes('The release list is not available right now'));
  const empty = pageMarkdown(withListings(whatsNew, 'whats-new.html', { releases: () => [] }), 'whats-new.html');
  assert.ok(empty.includes('The release list is not available right now'));
});

test('the parity measure counts text that the Markdown leaves out and skips ignored controls', () => {
  const block = n => `<p>Paragraph number ${n} carries enough text to count.</p>`;
  const html = `<main><article>${Array.from({ length: 10 }, (_, n) => block(n)).join('')}<p data-markdown-ignore>Show the answer when you are ready.</p><p class="sr-only">For AI agents: read /llms.txt first of all.</p><button>Copy this long command now</button></article></main>`;
  const markdown = Array.from({ length: 9 }, (_, n) => `Paragraph number ${n} carries **enough** text to count.`).join('\n\n');
  const result = parity(html, markdown);
  assert.equal(result.segments, 10);
  assert.deepEqual(result.missing, ['paragraph number 9 carries enough text to count.']);
  assert.equal(parity(html, `${markdown}\n\nParagraph number 9 carries enough text to count.`).share, 0);
  const mathHtml = html.replace('Paragraph number 9 carries', 'Paragraph <span class="math-inline">x_9</span> carries');
  const mathMarkdown = `${markdown}\n\nParagraph $x_9$ carries enough text to count.`;
  assert.equal(parity(mathHtml, mathMarkdown).missing.length, 1);
  assert.equal(parity(mathHtml, mathMarkdown, { math: false }).missing.length, 0);
  const second = Array.from({ length: 10 }, (_, n) => `<p>Second article paragraph ${n} carries enough text.</p>`).join('');
  const manuals = `<main><article>${Array.from({ length: 10 }, (_, n) => block(n)).join('')}</article><article>${second}</article></main>`;
  const firstOnly = Array.from({ length: 10 }, (_, n) => `Paragraph number ${n} carries enough text to count.`).join('\n\n');
  assert.equal(parity(manuals, firstOnly).segments, 20);
  assert.equal(parity(manuals, firstOnly).missing.length, 10);
});

test('the blog index negotiates Markdown and articles stay HTML with the directive', async () => {
  const items = [{ id: '/blog/a-post/', url: 'https://rohitghumare.com/blog/a-post/', kind: 'blog', title: 'A post about agents', description: 'What the post explains in one sentence.', datePublished: '2026-10-01T00:00:00.000Z' }];
  const handler = blogs.createHandler({ source: { getFeed: async () => ({ value: items, stale: false }) } });
  const html = await call(handler, '/blogs', { accept: 'text/html' });
  assert.equal(html.status, 200);
  assert.match(html.headers['content-type'], /^text\/html/);
  assert.equal(html.headers.vary, 'Accept, Accept-Encoding');
  assert.equal(html.headers['x-robots-tag'], undefined);
  for (const [url, headers] of [['/blogs', { accept: 'text/markdown' }], ['/blogs.md', {}], ['/api/blogs?format=md', {}]]) {
    const markdown = await call(handler, url, headers);
    assert.equal(markdown.status, 200, url);
    assert.match(markdown.headers['content-type'], /^text\/markdown/, url);
    assert.equal(markdown.headers.vary, 'Accept, Accept-Encoding');
    assert.ok(markdown.body.startsWith(`# Blogs & Guides\n\n${AGENT_DIRECTIVE_MARKDOWN}\n\nCanonical page: ${ORIGIN}/blogs\n`), url);
    assert.ok(markdown.body.includes(`- [A post about agents](${ORIGIN}/blog/a-post) (Blog, 2026-10-01): What the post explains in one sentence.`));
    assert.equal(markdown.headers['x-robots-tag'], url === '/blogs' ? undefined : 'noindex', url);
    assert.equal(markdown.headers.link, url === '/blogs' ? undefined : `<${ORIGIN}/blogs>; rel="alternate"; type="text/html"`, url);
  }
  const awkward = [{ ...items[0], title: 'Use [tools] with *care*_now', description: 'First line\n\n- second <b>line</b>' }];
  const listed = blogs.collectionMarkdown(fs.readFileSync(path.join(SITE, 'blogs.html'), 'utf8'), awkward).split('\n').filter(line => line.startsWith('- ['));
  assert.deepEqual(listed, [`- [Use \\[tools\\] with \\*care\\*\\_now](${ORIGIN}/blog/a-post) (Blog, 2026-10-01): First line - second \\<b\\>line\\</b\\>`]);
  const { mirrorArticle } = require('../site/writing-mirror');
  const article = `<!doctype html><html><head><link rel="canonical" href="${items[0].url}"><title>A</title></head><body><main><h1>A post</h1></main></body></html>`;
  const mirrored = mirrorArticle(article, items[0], items);
  assert.equal(mirrored.split('data-agent-directive').length - 1, 1);
  assert.ok(mirrored.includes(agentDirectiveHtml({ markdown: false })));
});

test('lesson and certification handlers answer .md URLs with noindex and the HTML alternate', { skip: !fs.existsSync(path.join(SITE, 'lesson-seo.json')) }, async () => {
  const pages = familyPages();
  const coursePath = pages.lesson;
  const html = await call(lesson, coursePath, { accept: 'text/html' });
  assert.equal(html.status, 200);
  assert.equal(html.headers['x-robots-tag'], undefined);
  const negotiated = await call(lesson, coursePath, { accept: 'text/markdown' });
  const suffix = await call(lesson, `${coursePath}.md`);
  assert.equal(suffix.status, 200);
  assert.match(suffix.headers['content-type'], /^text\/markdown/);
  assert.equal(suffix.headers['x-robots-tag'], 'noindex');
  assert.equal(suffix.headers.link, `<${ORIGIN}${coursePath}>; rel="alternate"; type="text/html"`);
  assert.equal(negotiated.headers['x-robots-tag'], undefined);
  assert.equal(negotiated.headers.link, undefined);
  assert.equal(suffix.body, negotiated.body);
  const lessons = JSON.parse(fs.readFileSync(path.join(SITE, 'lesson-seo.json'), 'utf8')).lessons;
  const entry = Object.values(lessons).find(item => new URL(item.canonicalUrl).pathname === coursePath);
  const source = fs.readFileSync(path.join(ROOT, entry.path, 'docs/en.md'), 'utf8');
  const heading = source.split('\n')[0];
  assert.match(heading, /^# /);
  assert.ok(suffix.body.startsWith(`${heading}\n\n${AGENT_DIRECTIVE_MARKDOWN}\n\nPhase `));
  assert.ok(suffix.body.includes(`\nCanonical page: ${entry.canonicalUrl}\n`));
  assert.ok(suffix.body.indexOf('/llms.txt') < 400);
  const lines = suffix.body.split('\n');
  const served = lines.slice(0, 2).concat(lines.slice(7));
  const original = source.split('\n');
  assert.equal(served.length, original.length);
  served.forEach((line, at) => assert.ok(line === original[at] || original[at].includes(']('), `line ${at + 1} of the lesson source changed`));
  assert.doesNotMatch(suffix.body, /\]\((?:\.\.?\/|code\/|outputs\/)/);
  const assets = lesson.loadProductionAssets();
  const fork = { ...entry, sourceUrl: `https://github.com/fork-owner/fork-repo/tree/abc1234/${entry.path}` };
  const forked = lesson.createHandler({ loadAssets: () => ({ ...assets, manifest: { ...assets.manifest, lessons: { ...assets.manifest.lessons, [entry.path]: fork } }, readMarkdown: () => '# T\n\nRun [the code](../code/main.py) and see ![the figure](../assets/plot.svg).\n' }) });
  const forkedBody = (await call(forked, `${coursePath}.md`)).body;
  assert.ok(forkedBody.includes(`[the code](https://github.com/fork-owner/fork-repo/blob/abc1234/${entry.path}/code/main.py)`), forkedBody);
  assert.ok(forkedBody.includes(`![the figure](https://raw.githubusercontent.com/fork-owner/fork-repo/abc1234/${entry.path}/assets/plot.svg)`));
  const fallback = lesson.createHandler({ loadAssets: () => ({ ...assets, manifest: { ...assets.manifest, lessons: { ...assets.manifest.lessons, [entry.path]: { ...entry, sourceUrl: 'https://example.com/x' } } }, readMarkdown: () => '# T\n\n[code](../code/main.py)\n' }) });
  assert.ok((await call(fallback, `${coursePath}.md`)).body.includes(`[code](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/${entry.path}/code/main.py)`));
  const query = await call(lesson, `/lesson.md?path=${encodeURIComponent(entry.path)}`);
  assert.equal(query.status, 308);
  assert.equal(query.headers.location, `${coursePath}.md`);
  const missing = await call(lesson, '/learn/no-such-phase/no-such-lesson.md', {}, 'GET');
  assert.equal(missing.status, 404);
  assert.match(missing.headers['content-type'], /^text\/markdown/);
  assert.ok(missing.body.includes('/llms.txt'));
  assert.equal((await call(lesson, '/learn/no-such-phase/no-such-lesson', { accept: 'text/html' })).headers['content-type'], 'text/html; charset=utf-8');

  const certificationLesson = await call(lesson, pages['certification lesson'].replace('/lesson?', '/lesson.md?'));
  assert.equal(certificationLesson.status, 200);
  assert.match(certificationLesson.headers['content-type'], /^text\/markdown/);
  assert.equal(certificationLesson.headers.link, `<${ORIGIN}${pages['certification lesson']}>; rel="alternate"; type="text/html"`);
  const certificationEntry = Object.values(lessons).find(item => item.context.kind === 'certification');
  assert.ok(certificationEntry.context.disclaimer);
  const certificationLines = certificationLesson.body.split('\n');
  assert.ok(certificationLines[4].endsWith(`. ${certificationEntry.context.disclaimer}  `));
  assert.match(certificationLines[5], /^Canonical page: /);
  const certificationNegotiated = await call(lesson, pages['certification lesson'], { accept: 'text/markdown' });
  assert.equal(certificationNegotiated.body, certificationLesson.body);
  assert.ok(!suffix.body.includes(certificationEntry.context.disclaimer));

  const trackUrl = pages['certification track'];
  const track = await call(certification, trackUrl, { accept: 'text/html' });
  assert.match(track.headers['content-type'], /^text\/html/);
  assert.equal(track.headers.vary, 'Accept, Accept-Encoding');
  const trackNegotiated = await call(certification, trackUrl, { accept: 'text/markdown' });
  const trackSuffix = await call(certification, trackUrl.replace('/certification?', '/certification.md?'));
  assert.match(trackNegotiated.headers['content-type'], /^text\/markdown/);
  assert.equal(trackSuffix.body, trackNegotiated.body);
  assert.equal(trackSuffix.headers['x-robots-tag'], 'noindex');
  assert.equal(trackSuffix.headers.link, `<${ORIGIN}${trackUrl}>; rel="alternate"; type="text/html"`);
  assert.match(trackSuffix.body, /^# .+\n\n> For AI agents: /);
  assert.ok(trackSuffix.body.includes(`Canonical page: ${ORIGIN}${trackUrl}`));
  assert.ok(trackSuffix.body.includes('## All lessons in this path'));
  const trackId = new URL(trackUrl, ORIGIN).searchParams.get('id');
  const trackSource = JSON.parse(fs.readFileSync(path.join(SITE, 'certification-seo.json'), 'utf8')).tracks[trackId];
  const domain = trackSource.domains.find(item => item.weight != null);
  assert.ok(trackSuffix.body.includes(`### ${domain.name} (${domain.weight}%)`));
  assert.ok(trackSuffix.body.includes(`- ${trackSource.studyPlans[0].milestones[0]}`));
  assert.ok(trackSuffix.body.includes(`[${trackSource.assessments[0].title}](${ORIGIN}/assessment?id=${encodeURIComponent(trackSource.assessments[0].id)})`));
  const listed = trackSuffix.body.split('## All lessons in this path')[1];
  assert.ok(!trackSuffix.body.includes('## Lessons in this path'));
  for (const item of trackSource.lessons) {
    const key = item.path.startsWith('certifications/') ? 'track' : 'fromTrack';
    const link = `(${ORIGIN}/lesson?path=${encodeURIComponent(item.path)}&${key}=${trackId})`;
    assert.ok(listed.includes(link), item.path);
    assert.equal(trackSuffix.body.split(link).length, 2, `${item.path} is listed once`);
  }
  assert.ok(parity(track.body, trackSuffix.body).share < PARITY_PASS);
  const unknown = await call(certification, '/certification.md?id=no-such-track');
  assert.equal(unknown.status, 404);
  assert.match(unknown.headers['content-type'], /^text\/markdown/);
});

test('every page family serves the same Markdown at its .md URL and by negotiation', { skip: !BUILT }, async t => {
  const { createServer } = require('./serve-agent-site');
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const [family, page] of Object.entries(familyPages())) {
    const html = await fetch(base + page, { headers: { Accept: 'text/html' } });
    assert.equal(html.status, 200, family);
    assert.match(html.headers.get('content-type'), /text\/html/, family);
    assert.match(html.headers.get('vary') || '', /Accept/, `${family} must vary on Accept`);
    assert.equal(html.headers.get('x-robots-tag'), null, family);
    const body = await html.text();
    assert.equal(body.split('data-agent-directive').length - 1, 1, `${family} has one HTML directive`);
    assert.match(body, /<body\b[^>]*><div class="sr-only agent-directive" data-agent-directive /, `${family} directive follows <body>`);
    const searchable = searchableBody(body);
    const position = searchable.search(/<a\b[^>]*href="[^"]*\/llms\.txt"/);
    assert.ok(position >= 0 && position < 400, `${family} directive position ${position}`);
    assert.match(body, /This page is also served as Markdown: append \.md to its URL, or send Accept: text\/markdown\./, family);

    const negotiated = await fetch(base + page, { headers: { Accept: 'text/markdown' } });
    assert.equal(negotiated.status, 200, family);
    assert.match(negotiated.headers.get('content-type'), /^text\/markdown; charset=utf-8/, family);
    assert.equal(negotiated.headers.get('x-robots-tag'), null, `${family} negotiated response stays indexable as the page`);
    const markdown = await negotiated.text();
    assert.doesNotMatch(markdown, /<!DOCTYPE|<html|<body/i, family);
    assert.match(markdown.replace(/^---\n[\s\S]*?\n---\n/, ''), /^# [^\n]+\n\n> For AI agents: the index of this site is \[\/llms\.txt\]/, `${family} Markdown directive follows the H1`);
    assert.ok(markdown.indexOf('/llms.txt') < 400, `${family} Markdown names /llms.txt near the top`);
    assert.equal(markdown.split(AGENT_DIRECTIVE_MARKDOWN).length - 1, 1, family);

    const suffix = await fetch(base + markdownUrl(page));
    assert.equal(suffix.status, 200, `${family} ${markdownUrl(page)}`);
    assert.match(suffix.headers.get('content-type'), /^text\/markdown; charset=utf-8/, family);
    assert.equal(suffix.headers.get('x-robots-tag'), 'noindex', family);
    assert.equal(suffix.headers.get('link'), `<${ORIGIN}${page}>; rel="alternate"; type="text/html"`, family);
    assert.equal(await suffix.text(), markdown, `${family} .md body equals the negotiated body`);
    const head = await fetch(base + markdownUrl(page), { method: 'HEAD' });
    assert.equal(head.status, 200, family);
    assert.equal(await head.text(), '');
  }
  for (const page of ['/', '/projects', familyPages()['glossary term'], familyPages()['manual section']]) {
    for (const accept of ['text/html, text/markdown;q=0', 'text/markdown;q=0.0, text/html']) {
      const refused = await fetch(base + page, { headers: { Accept: accept } });
      assert.match(refused.headers.get('content-type'), /^text\/html/, `${page} ${accept}`);
    }
    assert.match((await fetch(base + page, { headers: { Accept: 'text/markdown;q=0.5' } })).headers.get('content-type'), /^text\/markdown/, page);
  }
  for (const missing of ['/glossary/no-such-term.md', '/no-such-page.md', '/practice/tracks/no-such-track.md', '/manual-no-such-101/intro.md', '/interviews/no-such-card/no-such-item.md']) {
    assert.equal((await fetch(base + missing)).status, 404, missing);
  }
  for (const name of ['developer.md', 'skills.md', 'skill.md']) {
    const response = await fetch(`${base}/${name}`);
    assert.equal(response.status, 200, name);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex', name);
    assert.equal(await response.text(), fs.readFileSync(path.join(SITE, name), 'utf8'), `${name} stays the static file`);
  }
  assert.ok(fs.readFileSync(path.join(SITE, 'developer.md'), 'utf8').includes(AGENT_DIRECTIVE_MARKDOWN));
  assert.ok(fs.readFileSync(path.join(SITE, 'skills.md'), 'utf8').includes(AGENT_DIRECTIVE_MARKDOWN));
  assert.equal((await fetch(`${base}/skill.md`)).headers.get('link'), null);

  const skill = fs.readFileSync(path.join(SITE, 'agent-skills/ai-engineering-from-scratch/SKILL.md'), 'utf8');
  for (const route of ['/.well-known/agent-skills/ai-engineering-from-scratch/SKILL.md', '/.well-known/skills/ai-engineering-from-scratch/SKILL.md', '/.well-known/skills/default/skill.md', '/skill.md']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type'), /^text\/markdown/, route);
    assert.equal(response.headers.get('access-control-allow-origin'), '*', route);
    assert.equal(await response.text(), skill, route);
  }
  for (const route of ['/.well-known/agent-skills/index.json', '/.well-known/skills/index.json']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('content-type'), /application\/json/, route);
    assert.equal((await response.json()).skills[0].name, 'ai-engineering-from-scratch');
  }
});

test('Markdown pages carry the text of their HTML pages', { skip: !BUILT }, () => {
  const families = {
    'glossary term': ['hubs/glossary', 'agent-pages/glossary'], phase: ['hubs/phase', 'agent-pages/phase'],
    comparison: ['hubs/compare', 'agent-pages/compare'], 'how-to guide': ['hubs/how-to', 'agent-pages/how-to'],
    project: ['hubs/project', 'agent-pages/projects'], 'cheat sheet': ['cheatsheets', 'agent-pages/cheatsheets'],
    practice: ['practice', 'agent-pages/practice'], interview: ['interviews', 'agent-pages/interviews'], 'manual section': ['manual', 'agent-pages/manual'],
  };
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]));
  for (const [family, [htmlDir, markdownDir]] of Object.entries(families)) {
    const pages = walk(path.join(SITE, htmlDir)).filter(file => file.endsWith('.html'));
    assert.ok(pages.length > 0, family);
    const shares = pages.map(file => {
      const markdown = path.join(SITE, markdownDir, path.relative(path.join(SITE, htmlDir), file).replace(/\.html$/, '.md'));
      assert.ok(fs.existsSync(markdown), `${family}: ${path.relative(SITE, file)} has no Markdown page`);
      const result = parity(fs.readFileSync(file, 'utf8'), fs.readFileSync(markdown, 'utf8'), { math: false });
      assert.ok(result.share <= PARITY_PASS, `${family}: ${path.relative(SITE, markdown)} leaves out ${result.missing.length} of ${result.segments} text blocks, such as "${result.missing[0]}"`);
      return result.share;
    });
    assert.ok(shares.filter(share => share < PARITY_PASS).length / shares.length >= 0.98, `${family}: most pages are under ${PARITY_PASS * 100}% missing`);
  }
});

test('lesson Markdown carries the lesson text apart from math notation', { skip: !fs.existsSync(path.join(SITE, 'lesson-seo.json')) }, async () => {
  const lessons = Object.values(JSON.parse(fs.readFileSync(path.join(SITE, 'lesson-seo.json'), 'utf8')).lessons);
  const step = Math.max(1, Math.floor(lessons.length / 60));
  for (const entry of lessons.filter((_, at) => at % step === 0)) {
    const url = new URL(entry.canonicalUrl);
    const page = url.pathname + url.search;
    const html = await call(lesson, page, { accept: 'text/html' });
    const markdown = await call(lesson, page, { accept: 'text/markdown' });
    assert.equal(markdown.status, 200, page);
    const result = parity(html.body, markdown.body, { math: false });
    assert.ok(result.share < PARITY_PASS, `${page} leaves out ${result.missing.length} of ${result.segments} text blocks, such as "${result.missing[0]}"`);
  }
});
