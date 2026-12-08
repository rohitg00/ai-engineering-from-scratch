const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const { navigationDestination } = require('./cmdpalette.js');

const headerSource = fs.readFileSync(path.join(__dirname, 'header.js'), 'utf8');

function testLocation(url) {
  const parsed = new URL(url);
  return {
    href: parsed.href,
    hostname: parsed.hostname,
    origin: parsed.origin,
    pathname: parsed.pathname,
    protocol: parsed.protocol,
  };
}

function testLink(initialHref) {
  let href = initialHref;
  return {
    nodeType: 1,
    matches(selector) {
      return selector === 'a[href]';
    },
    closest(selector) {
      return selector === 'a[href]' ? this : null;
    },
    querySelectorAll() {
      return [];
    },
    getAttribute(name) {
      return name === 'href' ? href : null;
    },
    setAttribute(name, value) {
      if (name === 'href') href = value;
    },
    value() {
      return href;
    },
  };
}

function loadRouteRuntime(url, initialLinks = []) {
  const listeners = new Map();
  const observers = [];
  const document = {
    readyState: 'loading',
    documentElement: {},
    querySelectorAll(selector) {
      return selector === 'a[href]' ? initialLinks : [];
    },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(listener);
    },
  };
  class TestMutationObserver {
    constructor(callback) {
      this.callback = callback;
      observers.push(this);
    }
    observe() {}
  }
  const window = {
    location: testLocation(url),
  };
  vm.runInNewContext(headerSource, {
    URL,
    MutationObserver: TestMutationObserver,
    document,
    window,
  }, { filename: 'header.js' });
  return {
    api: window.AIFSRouteLinks,
    navigation: window.AIFSNavigation,
    click(link) {
      for (const listener of listeners.get('click') || []) listener({ target: link });
    },
    mutate(mutation) {
      for (const observer of observers) observer.callback([mutation]);
    },
  };
}

function runtimeRouteLinks(filename) {
  const source = fs.readFileSync(path.join(__dirname, filename), 'utf8');
  return Array.from(source.matchAll(/href="((?:lesson|certification)\?[^"<]+)"/g), match => (
    match[1].replaceAll('&amp;', '&')
  ));
}

test('plain static preview rewrites every route-producing site surface', () => {
  const surfaces = [
    ['index.html', /Start the Course/],
    ['catalog.html', /data-generated-discovery="lesson"/],
    ['lesson.html', /lesson-nav-btn next/],
    ['certifications.html', /certification\?id=/],
    ['learning-paths.html', /learningPath=/],
  ];
  const hrefs = [];
  for (const [filename, marker] of surfaces) {
    const source = fs.readFileSync(path.join(__dirname, filename), 'utf8');
    assert.match(source, marker, `${filename} no longer contains its expected route surface`);
    const routes = runtimeRouteLinks(filename);
    assert.ok(routes.length > 0, `${filename} has no route links to exercise`);
    hrefs.push(...routes);
  }

  const links = hrefs.map(testLink);
  loadRouteRuntime('http://127.0.0.1:8000/site/index.html', links);
  assert.equal(links.every(link => /^(?:lesson|certification)\.html\?/.test(link.value())), true);

  const directFileLinks = runtimeRouteLinks('learning-paths.html').map(testLink);
  loadRouteRuntime('file:///tmp/ai-engineering-from-scratch/site/learning-paths.html', directFileLinks);
  assert.equal(directFileLinks.every(link => link.value().startsWith('lesson.html?')), true);
  assert.match(fs.readFileSync(path.join(__dirname, 'learning-paths.html'), 'utf8'), />Study specialist lessons<\/a>/);
});

test('shared adapter covers dynamically inserted links, click races, and command palette navigation', () => {
  const runtime = loadRouteRuntime('http://localhost:8000/site/index.html');
  const inserted = testLink('lesson?path=phases%2F00-setup-and-tooling%2F01-dev-environment');
  runtime.mutate({ type: 'childList', addedNodes: [inserted] });
  assert.equal(inserted.value(), 'lesson.html?path=phases%2F00-setup-and-tooling%2F01-dev-environment');

  inserted.setAttribute('href', 'certification?id=claude-ccar-f');
  runtime.mutate({ type: 'attributes', target: inserted, addedNodes: [] });
  assert.equal(inserted.value(), 'certification.html?id=claude-ccar-f');

  const immediate = testLink('lesson?path=phases%2F14-agent-engineering%2F47-outcomes-before-output');
  runtime.click(immediate);
  assert.equal(immediate.value(), 'lesson.html?path=phases%2F14-agent-engineering%2F47-outcomes-before-output');

  assert.equal(
    navigationDestination('certification?id=claude-ccar-f', runtime.api),
    'certification.html?id=claude-ccar-f'
  );
});

test('deployed routes and canonical SEO URLs remain extensionless', () => {
  const production = loadRouteRuntime('https://aiengineeringfromscratch.com/index.html');
  assert.equal(
    production.api.adaptHref('lesson?path=phases%2F00-setup-and-tooling%2F01-dev-environment'),
    'lesson?path=phases%2F00-setup-and-tooling%2F01-dev-environment'
  );
  assert.equal(
    production.api.adaptHref('certification?id=claude-ccar-f'),
    'certification?id=claude-ccar-f'
  );

  const lesson = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const certification = fs.readFileSync(path.join(__dirname, 'certification.html'), 'utf8');
  assert.match(lesson, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/lesson">/);
  assert.match(certification, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/certification">/);
  assert.doesNotMatch(lesson, /rel="canonical"[^>]+lesson\.html/);
  assert.doesNotMatch(certification, /rel="canonical"[^>]+certification\.html/);
});

test('all page links use clean production URLs and remain usable in static previews', () => {
  const production = loadRouteRuntime('https://aiengineeringfromscratch.com/projects');
  const preview = loadRouteRuntime('http://localhost:8000/site/projects.html');
  const pages = fs.readdirSync(__dirname).filter(name => name.endsWith('.html') && name !== '404.html');
  for (const page of pages) {
    const clean = page === 'index.html' ? './' : page.slice(0, -5);
    assert.equal(production.api.adaptHref(page + '?id=x&stage=y#main'), clean + '?id=x&stage=y#main', page);
    if (page !== 'index.html') assert.equal(preview.api.adaptHref(clean + '?id=x&stage=y#main'), page + '?id=x&stage=y#main', page);
  }
  for (const href of ['https://elsewhere.example/projects.html', '//elsewhere.example/lesson.html', '#main', 'style.css', '/api/resource?path=/project.html']) {
    assert.equal(production.api.adaptHref(href), href);
  }
  const link = testLink('project.html?id=dataset-split-auditor&stage=03-split-groups');
  production.mutate({ type: 'childList', addedNodes: [link] });
  assert.equal(link.value(), 'project?id=dataset-split-auditor&stage=03-split-groups');
});

test('the free credits link opens its generated page in a static preview and stays clean in production', () => {
  const preview = loadRouteRuntime('http://127.0.0.1:8080/index.html');
  const production = loadRouteRuntime('https://aiengineeringfromscratch.com/');
  assert.equal(preview.api.adaptHref('/free-credits'), '/hubs/index/free-credits.html');
  assert.equal(preview.api.adaptHref('/free-credits#program-aws-activate'), '/hubs/index/free-credits.html#program-aws-activate');
  assert.equal(production.api.adaptHref('/free-credits'), '/free-credits');
  const rootPreview = loadRouteRuntime('http://localhost:8000/site/index.html');
  assert.equal(rootPreview.api.adaptHref('/free-credits#program-aws-activate'), '/site/hubs/index/free-credits.html#program-aws-activate');
  const filePreview = loadRouteRuntime('file:///tmp/ai-engineering-from-scratch/site/catalog.html');
  assert.equal(filePreview.api.adaptHref('/free-credits'), '/tmp/ai-engineering-from-scratch/site/hubs/index/free-credits.html');
});

function navigationKey(href) {
  const target = href.charAt(0) === '#' ? `index.html${href}` : href;
  const parsed = new URL(target, 'https://aiengineeringfromscratch.com/');
  let file = parsed.pathname.split('/').pop() || 'index.html';
  if (!file.includes('.')) file += '.html';
  return file === 'index.html' ? file + parsed.hash : file;
}

function menuDestinations() {
  const { SITE_HEADER } = require('./build-hubs');
  const navs = fs.readdirSync(__dirname).filter(name => name.endsWith('.html')).map(name => fs.readFileSync(path.join(__dirname, name), 'utf8')).concat(SITE_HEADER)
    .map(source => (source.match(/<nav class="header-nav"[^>]*>([\s\S]*?)<\/nav>/) || [])[1] || '');
  const hrefs = navs.flatMap(nav => Array.from(nav.matchAll(/<a href="([^"]+)"/g), match => match[1])).filter(href => !/^https?:/.test(href) && href !== '/');
  const ensured = Array.from(headerSource.matchAll(/ensureNavigationLink\(nav, '([^']+)'/g), match => match[1]);
  return Array.from(new Set(hrefs.concat(ensured).map(navigationKey).concat('newsletter')));
}

test('the menu places every destination exactly once, in a group, with its own inline icon', () => {
  const { navigation } = loadRouteRuntime('https://aiengineeringfromscratch.com/');
  const order = Array.from(navigation.order);
  assert.equal(new Set(order).size, order.length);
  const fallback = navigation.iconHtml('not-a-destination');
  for (const key of menuDestinations()) {
    assert.equal(order.filter(item => item === key).length, 1, key);
    const icon = navigation.iconHtml(key);
    assert.match(icon, /^<svg class="header-nav-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1\.25"[^>]* aria-hidden="true" focusable="false"><path d="[^"]+"\/><\/svg>$/, key);
    assert.notEqual(icon, fallback, key);
  }
  assert.deepEqual(Array.from(navigation.groups, group => group.label), ['Learn', 'Reference', 'Yours', '']);
  assert.equal(navigation.groups[navigation.groupIndex('free-credits.html')].keys[0], 'free-credits.html');
  assert.doesNotMatch(headerSource, /<img|\.woff|icon-font|https:\/\/[^'"]*\.svg/);
});

test('the menu opens with a short animation only for pointer clicks and honours reduced motion', () => {
  assert.match(headerSource, /toggle\.addEventListener\('click', function \(event\) \{ setOpen\(!open, false, event\.detail > 0\); \}\)/);
  assert.match(headerSource, /nav\.classList\.toggle\('header-nav-animate', open && !!animate\)/);
  const styles = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
  assert.doesNotMatch(styles, /transition:\s*all/);
  const animation = styles.match(/\.header-nav\.header-nav-animate \{\n  animation: header-nav-in (\d+)ms var\(--ease-out\);\n  transform-origin: top right;\n\}/);
  assert.ok(animation && Number(animation[1]) <= 200);
  assert.match(styles, /@keyframes header-nav-in \{\n  from \{\n    opacity: 0;\n    transform: scale\(0\.97\);/);
  const reduced = styles.lastIndexOf('@media (prefers-reduced-motion: reduce) {\n  .header-nav.header-nav-animate {\n    animation: none;');
  assert.ok(reduced > styles.indexOf(animation[0]));
  assert.match(styles, /\.header-nav a \{\n  transition: transform var\(--motion-press\) var\(--ease-out\)/);
  assert.match(styles, /\.header-nav a:active \{\n  transform: scale\(0\.97\);/);
  assert.match(styles, /\.header-nav a,\n\.header-nav \.header-github \{[^}]*min-height: 44px;/);
  assert.doesNotMatch(styles, /^\.header-nav a:hover/m);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\) \{\n  \.header-nav a:hover \{\n    background: var\(--blueprint-tint\);/);
});
