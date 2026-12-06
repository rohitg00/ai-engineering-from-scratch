const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { cleanHref, cleanHtml, cleanSite } = require('./clean-urls');
const config = require('../vercel.json');
const { once } = require('node:events');
const { createServer } = require('../scripts/serve-agent-site');

const routeHandles = pathname => config.routes.some(rule => !rule.has && new RegExp('^' + rule.src + '$').test(pathname));
const pageRule = (source, pathname) => source === pathname || (source.includes(':page(') && new RegExp('^' + source.replace(':page(', '(?:').replace(/\.html$/, '\\.html') + '$').test(pathname));

test('every public HTML page has a clean route and an old-URL redirect', () => {
  const pages = fs.readdirSync(__dirname).filter(name => name.endsWith('.html') && name !== '404.html');
  for (const name of pages) {
    const route = '/' + name.slice(0, -5);
    if (name === 'index.html') {
      assert.ok(config.redirects.some(rule => rule.source === '/index' && rule.destination === '/'));
      continue;
    }
    assert.ok(config.rewrites.some(rule => pageRule(rule.source, route)) || routeHandles(route), route);
    const legacyHandler = routeHandles('/' + name);
    const redirect = config.redirects.some(rule => {
      const pattern = rule.source.replace(':page(', '(?:');
      return new RegExp('^' + pattern + '$').test('/' + name) && rule.permanent;
    });
    assert.ok(legacyHandler || redirect, name);
  }
  const catchAll = config.rewrites.filter(rule => rule.source === '/:path*');
  assert.ok(catchAll.length && catchAll.every(rule => rule.has && rule.destination === '/api/page-not-found'));
  assert.equal(config.trailingSlash, false);
});

test('page links preserve query encoding, fragments and external destinations', () => {
  const pages = new Set(['index', 'project', 'catalog']);
  assert.equal(cleanHref('project.html?id=dataset-split-auditor&stage=03-split-groups#main', pages), 'project?id=dataset-split-auditor&stage=03-split-groups#main');
  assert.equal(cleanHref('/catalog.html?q=a%26b', pages), '/catalog?q=a%26b');
  assert.equal(cleanHref('index.html#contents', pages), './#contents');
  assert.equal(cleanHref('https://aiengineeringfromscratch.com/index.html', pages), 'https://aiengineeringfromscratch.com/');
  for (const href of ['https://example.com/project.html', '../examples/project.html', 'style.css', 'missing.html', '/project-content/demo.html']) {
    assert.equal(cleanHref(href, pages), href);
  }
});

test('built HTML publishes clean links and identities without rewriting inline code or assets', () => {
  const pages = new Set(['index', 'projects']);
  const source = '<link rel="canonical" href="https://aiengineeringfromscratch.com/projects.html">'
    + '<a href="projects.html#ladder">Projects</a><a href="index.html#contents">Home</a>'
    + '<script>const example = \'<a href="projects.html">example</a>\';</script>'
    + '<script src="header.js?v=abc"></script><!-- <a href="projects.html"> -->';
  const output = cleanHtml(source, pages);
  assert.match(output, /rel="canonical" href="https:\/\/aiengineeringfromscratch.com\/projects"/);
  assert.match(output, /href="projects#ladder"/);
  assert.match(output, /href="\.\/#contents"/);
  assert.match(output, /const example = '<a href="projects.html">example<\/a>'/);
  assert.match(output, /src="header.js\?v=abc"/);
  assert.match(output, /<!-- <a href="projects.html"> -->/);
  assert.equal(cleanHtml(output, pages), output);
});

test('build output keeps sitemap, discovery links and HTML identities consistent', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-clean-urls-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'index.html'), '<a href="projects.html">Projects</a>');
  fs.writeFileSync(path.join(root, 'projects.html'), '<link rel="canonical" href="https://aiengineeringfromscratch.com/projects.html">');
  fs.writeFileSync(path.join(root, 'manuals.html'), '<link rel="canonical" href="https://aiengineeringfromscratch.com/manuals.html">');
  fs.writeFileSync(path.join(root, 'manual-demo-101.html'), '<link rel="canonical" href="https://aiengineeringfromscratch.com/manual-demo-101.html">');
  fs.writeFileSync(path.join(root, 'sitemap.xml'), '<urlset><url><loc>https://aiengineeringfromscratch.com/index.html</loc></url>'
    + '<url><loc>https://aiengineeringfromscratch.com/manuals.html</loc></url>'
    + '<url><loc>https://aiengineeringfromscratch.com/manual-demo-101.html</loc></url></urlset>');
  fs.writeFileSync(path.join(root, 'llms.txt'), '[Projects](https://aiengineeringfromscratch.com/projects.html)');
  cleanSite(root);
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/aiengineeringfromscratch.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/aiengineeringfromscratch.com\/projects<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/aiengineeringfromscratch.com\/manuals<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/aiengineeringfromscratch.com\/manual-demo-101<\/loc>/);
  assert.match(fs.readFileSync(path.join(root, 'manual-demo-101.html'), 'utf8'), /href="https:\/\/aiengineeringfromscratch.com\/manual-demo-101"/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'llms.txt'), 'utf8'), /\.html/);
  cleanSite(root);
  assert.equal(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'), sitemap);
});

test('bare project requests recover through the catalog while selected projects move to their own page', () => {
  const id = { type: 'query', key: 'id', value: '(?<id>[a-z0-9][a-z0-9-]*)' };
  const rules = config.redirects.filter(rule => rule.source === '/project');
  assert.deepEqual(rules, [
    { source: '/project', has: [id], destination: '/projects/:id', permanent: true },
    { source: '/project', missing: [{ type: 'query', key: 'id' }], destination: '/projects', permanent: false },
  ]);
  const legacy = config.redirects.findIndex(rule => rule.source === '/project.html');
  assert.deepEqual(config.redirects[legacy], { source: '/project.html', has: [id], destination: '/projects/:id', permanent: true });
  assert.ok(legacy < config.redirects.findIndex(rule => rule.source.startsWith('/:page(about|')));
  assert.deepEqual(config.redirects[legacy + 1], { source: '/project.html', missing: [{ type: 'query', key: 'id' }], destination: '/projects', permanent: true });
  assert.equal(config.rewrites.find(rule => rule.source === '/project').destination, '/api/page-not-found');
  assert.equal(config.rewrites.find(rule => rule.source === '/projects/:id([a-z0-9-]+)' && !rule.has).destination, '/hubs/project/:id.html');
  assert.ok(config.redirects.some(rule => rule.source === '/hubs/project/:id([a-z0-9-]+).html' && rule.destination === '/projects/:id' && rule.permanent));
  assert.equal(fs.existsSync(path.join(__dirname, 'projects')), false, 'a site/projects directory would sit beside projects.html');
});

test('each ready project has a static page at /projects/<id> and old query links reach it in one redirect', async t => {
  const pages = path.join(__dirname, 'hubs', 'project');
  assert.ok(fs.existsSync(pages), 'run node site/build.js && node site/build-projects.js first');
  const id = fs.readdirSync(pages).find(name => name.endsWith('.html')).slice(0, -5);
  const html = fs.readFileSync(path.join(pages, id + '.html'), 'utf8');
  assert.match(html, new RegExp(`<link rel="canonical" href="https://aiengineeringfromscratch\\.com/projects/${id}">`));
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.doesNotMatch(html, /noindex/);
  assert.ok(html.match(/<title>([^<]+)<\/title>/)[1].length <= 60);
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  assert.deepEqual(graph.map(node => node['@type']), ['LearningResource', 'BreadcrumbList']);
  assert.deepEqual(graph[1].itemListElement.map(item => item.item), ['https://aiengineeringfromscratch.com/', 'https://aiengineeringfromscratch.com/projects', `https://aiengineeringfromscratch.com/projects/${id}`]);

  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(`${base}/projects/${id}`);
  assert.equal(page.status, 200);
  assert.equal(await page.text(), html);
  for (const legacy of [`/project?id=${id}`, `/project.html?id=${id}`]) {
    const response = await fetch(base + legacy, { redirect: 'manual' });
    assert.equal(response.status, 308, legacy);
    assert.equal(response.headers.get('location'), `/projects/${id}?id=${id}`);
  }
  const stage = await fetch(`${base}/project?id=${id}&stage=one`, { redirect: 'manual' });
  assert.equal(stage.headers.get('location'), `/projects/${id}?id=${id}&stage=one`);
  const raw = await fetch(`${base}/hubs/project/${id}.html`, { redirect: 'manual' });
  assert.equal(raw.status, 308);
  assert.equal(raw.headers.get('location'), `/projects/${id}`);
  assert.equal((await fetch(`${base}/projects/no-such-project`)).status, 404);
  assert.equal((await fetch(`${base}/project?id=no-such-project`)).status, 404);
  assert.equal((await fetch(`${base}/project?id=Not%20A%20Slug`, { redirect: 'manual' })).status, 404);
});

test('old section paths redirect to the pages that replaced them', async t => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const [from, status, to] of [
    ['/learn', 307, '/catalog'],
    ['/learn/math-foundations', 308, '/phase/math-foundations'],
    ['/blog', 308, '/blogs'],
    ['/guides', 308, '/blogs'],
    ['/blogs.html', 308, '/blogs'],
    ['/blogs.html?search=mcp', 308, '/blogs?search=mcp'],
    ['/cheatsheets/index.html', 308, '/cheatsheets'],
    ['/cheatsheets/index', 308, '/cheatsheets'],
  ]) {
    const response = await fetch(base + from, { redirect: 'manual' });
    assert.equal(response.status, status, from);
    assert.equal(response.headers.get('location'), to, from);
  }
  const lessonRewrite = config.rewrites.find(rule => rule.source.startsWith('/learn/'));
  assert.equal(lessonRewrite.source, '/learn/:cleanPhase([a-z0-9-]+)/:cleanLesson([a-z0-9-]+)');
  assert.ok(config.redirects.findIndex(rule => rule.source === '/cheatsheets/index.html') < config.redirects.findIndex(rule => rule.source === '/cheatsheets/:topic([a-z0-9-]+).html'));
});

test('agent discovery uses clean URLs without changing lesson or project source Markdown', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-clean-agents-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const site = path.join(root, 'site');
  fs.mkdirSync(path.join(site, 'agent-pages'), { recursive: true });
  fs.mkdirSync(path.join(root, 'generated'));
  fs.writeFileSync(path.join(site, 'project.html'), '');
  fs.writeFileSync(path.join(site, 'projects.html'), '');
  const markdown = '[Example](https://aiengineeringfromscratch.com/project.html?id=demo)';
  const resources = [{ url: 'https://aiengineeringfromscratch.com/project.html?id=demo', markdown,
    sourceUrl: 'https://github.com/example/repo/blob/main/project.html' }];
  const resourcesPath = path.join(root, 'generated/agent-content.json');
  fs.writeFileSync(resourcesPath, JSON.stringify(resources));
  const pagePath = path.join(site, 'agent-pages/projects.md');
  fs.writeFileSync(pagePath, '[Projects](https://aiengineeringfromscratch.com/projects.html)');
  cleanSite(site);
  assert.equal(fs.readFileSync(pagePath, 'utf8'), '[Projects](https://aiengineeringfromscratch.com/projects)');
  assert.deepEqual(JSON.parse(fs.readFileSync(resourcesPath, 'utf8')), [{ ...resources[0],
    url: 'https://aiengineeringfromscratch.com/project?id=demo' }]);
});

test('glossary term pages and phase hubs route beside /glossary without colliding with it', async t => {
  const hubs = path.join(__dirname, 'hubs');
  assert.ok(fs.existsSync(path.join(hubs, 'glossary')) && fs.existsSync(path.join(hubs, 'phase')), 'run node site/build.js first');
  assert.equal(fs.existsSync(path.join(__dirname, 'glossary')), false, 'a site/glossary directory would sit beside glossary.html');
  for (const kind of ['glossary', 'phase']) {
    const source = `/${kind}/:page([a-z0-9-]+)`;
    const markdown = config.rewrites.findIndex(rule => rule.source === source && rule.has);
    const html = config.rewrites.findIndex(rule => rule.source === source && !rule.has);
    assert.ok(markdown >= 0 && markdown < html, source);
    assert.equal(config.rewrites[markdown].destination, `/agent-pages/${kind}/:page.md`);
    assert.equal(config.rewrites[html].destination, `/hubs/${kind}/:page.html`);
    assert.ok(config.redirects.some(rule => rule.source === `/hubs/${kind}/:page([a-z0-9-]+).html` && rule.destination === `/${kind}/:page` && rule.permanent));
  }
  const pages = new Set(fs.readdirSync(__dirname).filter(name => name.endsWith('.html')).map(name => name.slice(0, -5)));
  for (const href of ['glossary/adamw', '/glossary/adamw', 'phase/deep-learning-core', '/glossary#relu']) assert.equal(cleanHref(href, pages), href);

  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const glossary = await fetch(base + '/glossary');
  assert.equal(glossary.status, 200);
  assert.equal(await glossary.text(), fs.readFileSync(path.join(__dirname, 'glossary.html'), 'utf8'));
  assert.equal((await fetch(base + '/glossary.html', { redirect: 'manual' })).headers.get('location'), '/glossary');
  const phaseIndex = await fetch(base + '/phase', { redirect: 'manual' });
  assert.equal(phaseIndex.status, 307);
  assert.equal(phaseIndex.headers.get('location'), '/catalog');
  for (const kind of ['glossary', 'phase']) {
    const slug = fs.readdirSync(path.join(hubs, kind)).find(name => name.endsWith('.html')).slice(0, -5);
    const page = await fetch(`${base}/${kind}/${slug}`);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(page.headers.get('vary'), /Accept/);
    assert.equal(await page.text(), fs.readFileSync(path.join(hubs, kind, slug + '.html'), 'utf8'));
    const markdown = await fetch(`${base}/${kind}/${slug}`, { headers: { Accept: 'text/markdown' } });
    assert.equal(markdown.status, 200);
    assert.match(markdown.headers.get('content-type'), /text\/markdown/);
    assert.match(await markdown.text(), new RegExp(`^# [\\s\\S]+Canonical page: https://aiengineeringfromscratch\\.com/${kind}/${slug}\\n`));
    const legacy = await fetch(`${base}/hubs/${kind}/${slug}.html`, { redirect: 'manual' });
    assert.equal(legacy.status, 308);
    assert.equal(legacy.headers.get('location'), `/${kind}/${slug}`);
    assert.equal((await fetch(`${base}/${kind}/no-such-${kind}`)).status, 404);
    assert.equal((await fetch(`${base}/${kind}/no-such-${kind}`, { headers: { Accept: 'text/markdown' } })).status, 404);
  }
});

test('HTTP redirects preserve selected projects, query encoding and clean-page content', async t => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const pages = fs.readdirSync(__dirname).filter(name => name.endsWith('.html') && name !== '404.html' && !routeHandles('/' + name));
  for (const name of pages) {
    const query = '?id=dataset-split-auditor&stage=03-split-groups&q=a%26b';
    const response = await fetch(base + '/' + name + query, { redirect: 'manual' });
    assert.equal(response.status, 308, name);
    let destination = (name === 'index.html' ? '/' : '/' + name.slice(0, -5)) + query;
    if (name === 'project.html') destination = '/projects/dataset-split-auditor' + query;
    assert.equal(response.headers.get('location'), destination);
    if (routeHandles(destination.split('?')[0])) continue;
    assert.equal((await fetch(base + destination)).status, 200, destination);
  }
  const bareLegacy = await fetch(base + '/project.html', { redirect: 'manual' });
  assert.equal(bareLegacy.status, 308);
  assert.equal(bareLegacy.headers.get('location'), '/projects');
  const bare = await fetch(base + '/project', { redirect: 'manual' });
  assert.equal(bare.status, 307);
  assert.equal(bare.headers.get('location'), '/projects');
  assert.equal((await fetch(base + '/no-such-clean-page')).status, 404);
  const head = await fetch(base + '/projects', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('manual section pages are served at clean nested URLs and nested pages get clean links', async t => {
  const root = path.join(__dirname, 'manual');
  const existed = fs.existsSync(root);
  const dir = path.join(root, 'manual-zz-probe-101');
  fs.mkdirSync(dir, { recursive: true });
  t.after(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    if (!existed) fs.rmSync(root, { recursive: true, force: true });
  });
  fs.writeFileSync(path.join(dir, 'probe.html'), '<a href="manuals.html">Manuals</a>');
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(base + '/manual-zz-probe-101/probe');
  assert.equal(page.status, 200);
  assert.equal(await page.text(), '<a href="manuals.html">Manuals</a>');
  for (const legacy of ['/manual/manual-zz-probe-101/probe.html', '/manual/manual-zz-probe-101/probe']) {
    const response = await fetch(base + legacy, { redirect: 'manual' });
    assert.equal(response.status, 308, legacy);
    assert.equal(response.headers.get('location'), '/manual-zz-probe-101/probe');
  }
  assert.equal((await fetch(base + '/manual-zz-probe-101/missing')).status, 404);

  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-nested-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  fs.writeFileSync(path.join(site, 'manuals.html'), '');
  fs.mkdirSync(path.join(site, 'manual', 'manual-demo-101'), { recursive: true });
  fs.writeFileSync(path.join(site, 'manual', 'manual-demo-101', 'intro.html'), '<a href="manuals.html">Manuals</a>');
  cleanSite(site);
  assert.equal(fs.readFileSync(path.join(site, 'manual', 'manual-demo-101', 'intro.html'), 'utf8'), '<a href="manuals">Manuals</a>');
});

test('robots.txt lets search and answer crawlers in and lists every sitemap', () => {
  const robots = fs.readFileSync(path.join(__dirname, 'robots.txt'), 'utf8');
  const groups = new Map();
  for (const block of robots.split(/\n\s*\n/)) {
    const agent = block.match(/^User-agent:\s*(\S+)/m);
    if (agent) groups.set(agent[1], /^Disallow:\s*\/\s*$/m.test(block) ? 'blocked' : 'allowed');
  }
  for (const agent of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Claude-SearchBot', 'ClaudeBot', 'Applebot', 'YouBot', 'DuckDuckBot']) {
    assert.equal(groups.get(agent), 'allowed', agent);
  }
  for (const map of ['sitemap.xml', 'sitemap-index.xml', 'sitemap-manuals.xml']) {
    assert.match(robots, new RegExp(`^Sitemap: https://aiengineeringfromscratch\\.com/${map.replace('.', '\\.')}$`, 'm'));
  }
});

test('links to course lessons use the canonical lesson URL, so a crawler follows no redirect', t => {
  const { cleanLessonHref, lessonCanonicals } = require('./clean-urls');
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-links-'));
  t.after(() => fs.rmSync(site, { recursive: true, force: true }));
  fs.writeFileSync(path.join(site, 'lesson-seo.json'), JSON.stringify({ lessons: {
    'phases/01-math/01-vectors': { path: 'phases/01-math/01-vectors', canonicalUrl: 'https://aiengineeringfromscratch.com/learn/math/vectors' },
    'certifications/claude/lessons/00-strategy': { path: 'certifications/claude/lessons/00-strategy', canonicalUrl: 'https://aiengineeringfromscratch.com/lesson?path=certifications%2Fclaude%2Flessons%2F00-strategy' },
  } }));
  const lessons = lessonCanonicals(site);
  assert.deepEqual([...lessons], [['phases/01-math/01-vectors', '/learn/math/vectors']]);
  for (const [from, to] of [
    ['lesson?path=phases%2F01-math%2F01-vectors', '/learn/math/vectors'],
    ['lesson?path=phases/01-math/01-vectors', '/learn/math/vectors'],
    ['./lesson.html?path=phases/01-math/01-vectors/', '/learn/math/vectors'],
    ['/lesson?path=phases%2F01-math%2F01-vectors&amp;learningPath=math#build-it', '/learn/math/vectors?learningPath=math#build-it'],
    ['https://aiengineeringfromscratch.com/lesson?path=phases%2F01-math%2F01-vectors', 'https://aiengineeringfromscratch.com/learn/math/vectors'],
  ]) assert.equal(cleanLessonHref(from, lessons), to, from);
  for (const kept of [
    'lesson?path=certifications%2Fclaude%2Flessons%2F00-strategy',
    'lesson?path=phases%2F09-unknown%2F01-missing',
    'lesson?path=%E0%A4%A',
    'https://example.com/lesson?path=phases%2F01-math%2F01-vectors',
    'lesson',
    '/learn/math/vectors',
  ]) assert.equal(cleanLessonHref(kept, lessons), kept, kept);
  assert.equal(cleanLessonHref('lesson?path=phases%2F01-math%2F01-vectors', new Map()), 'lesson?path=phases%2F01-math%2F01-vectors');

  fs.writeFileSync(path.join(site, 'catalog.html'), '<html><head></head><body><a href="lesson?path=phases%2F01-math%2F01-vectors">Vectors</a><a href="lesson?path=certifications%2Fclaude%2Flessons%2F00-strategy">Strategy</a><script>var link = \'<a href="lesson?path=\' + encodeURIComponent(p) + \'">\';</script></body></html>');
  cleanSite(site);
  const html = fs.readFileSync(path.join(site, 'catalog.html'), 'utf8');
  assert.ok(html.includes('<a href="/learn/math/vectors">Vectors</a>'));
  assert.ok(html.includes('<a href="lesson?path=certifications%2Fclaude%2Flessons%2F00-strategy">Strategy</a>'));
  assert.ok(html.includes('<a href="lesson?path=\' + encodeURIComponent(p) + \'">'));
});
