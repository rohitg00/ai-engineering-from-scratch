#!/usr/bin/env node

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { lessonFacts } = require('../lib/lesson-document');
const vm = require('node:vm');
const zlib = require('node:zlib');

const {
  FIGURE_PROVIDER_ORDER,
  buildSeoManifests,
  buildFigureProviderManifest,
  discoverFigureProviderOrder,
  discoverUsedFigureIds,
  discoverArtifacts,
  lessonDocumentSeo,
  parseLearningPaths,
  parseCertifications,
  parseReadme,
  parseRoadmap,
  renderCatalogDiscovery,
  renderCertificationDiscovery,
  serializeFigureProviderManifest,
} = require('./build.js');
const {
  learningPathDestination,
  rebuildIndex,
  resultIndexForEnter,
  search,
} = require('./cmdpalette.js');
const { layout, renderCard, renderPixels } = require('../lib/og-render');
const { PAGES, lessonCard, pageCard, trackCard } = require('../lib/og-cards');

test('CloudOps practice records and capstone render as clickable links', () => {
  const { parseMd } = require('./lesson-markdown');
  const root = path.join(__dirname, '..');
  const track = require('../certifications/aws/tracks/soa-c03.json');
  const capstone = track.lessons.find(lesson => lesson.role === 'capstone').path;
  const capstoneLink = 'https://aiengineeringfromscratch.com/lesson?path=' + capstone;
  for (const lesson of track.lessons) {
    const artifact = lesson.path + '/outputs/decision-record.md';
    const artifactLink = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/' + artifact;
    const html = parseMd(fs.readFileSync(path.join(root, lesson.path, 'docs/en.md'), 'utf8'));
    assert.ok(fs.existsSync(path.join(root, artifact)), artifact);
    assert.ok(html.includes('<a href="' + artifactLink + '"'), lesson.path);
    if (lesson.path !== capstone) assert.ok(html.includes('<a href="' + capstoneLink + '"'), lesson.path);
  }
});

function loadContentSource(options = {}) {
  const context = {
    URL,
    window: {
      __AIFS_SOURCE: options.source,
      __AIFS_REF: options.ref,
      location: {
        hostname: options.hostname || 'localhost',
        href: 'http://localhost/site/lesson.html',
      },
    },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, 'content-source.js'), 'utf8'),
    context
  );
  return context.window.AIFSContentSource;
}

function createMcpTestDom() {
  const ids = new Map();

  class TestNode {
    constructor(tagName, text = '') {
      this.nodeType = tagName ? 1 : 3;
      this.tagName = tagName ? tagName.toUpperCase() : '';
      this.parentNode = null;
      this.childNodes = [];
      this.attributes = new Map();
      this.listeners = new Map();
      this.className = '';
      this._id = '';
      this._text = String(text);
      this._innerHtml = '';
    }

    get children() {
      return this.childNodes.filter(child => child.nodeType === 1);
    }

    get firstChild() {
      return this.childNodes[0] || null;
    }

    get id() {
      return this._id;
    }

    set id(value) {
      if (this._id && ids.get(this._id) === this) ids.delete(this._id);
      this._id = String(value || '');
      if (this._id) ids.set(this._id, this);
    }

    get textContent() {
      if (this.nodeType === 3) return this._text;
      return this._text + this.childNodes.map(child => child.textContent).join('');
    }

    set textContent(value) {
      this.childNodes.forEach(child => { child.parentNode = null; });
      this.childNodes = [];
      this._text = String(value ?? '');
      this._innerHtml = '';
    }

    get innerHTML() {
      return this._innerHtml || this.textContent;
    }

    set innerHTML(value) {
      this.childNodes.forEach(child => { child.parentNode = null; });
      this.childNodes = [];
      this._text = '';
      this._innerHtml = String(value ?? '');
    }

    setAttribute(name, value) {
      const normalized = String(value);
      if (name === 'id') this.id = normalized;
      else if (name === 'class') this.className = normalized;
      else this.attributes.set(name, normalized);
    }

    getAttribute(name) {
      if (name === 'id') return this.id || null;
      if (name === 'class') return this.className || null;
      return this.attributes.has(name) ? this.attributes.get(name) : null;
    }

    hasAttribute(name) {
      return this.getAttribute(name) !== null;
    }

    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      this._text = '';
      this._innerHtml = '';
      this.childNodes.push(child);
      child.parentNode = this;
      return child;
    }

    removeChild(child) {
      const index = this.childNodes.indexOf(child);
      if (index < 0) throw new Error('Cannot remove a node that is not a child');
      this.childNodes.splice(index, 1);
      child.parentNode = null;
      return child;
    }

    addEventListener(type, listener) {
      const listeners = this.listeners.get(type) || [];
      listeners.push(listener);
      this.listeners.set(type, listeners);
    }

    dispatchEvent(event) {
      const normalized = typeof event === 'string' ? { type: event } : event;
      if (!normalized.target) normalized.target = this;
      for (const listener of this.listeners.get(normalized.type) || []) listener.call(this, normalized);
      return true;
    }

    click() {
      this.dispatchEvent({ type: 'click', target: this });
    }
  }

  const document = {
    createElement(tagName) {
      return new TestNode(tagName);
    },
    createTextNode(text) {
      return new TestNode('', text);
    },
    getElementById(id) {
      return ids.get(id) || null;
    },
  };
  document.head = document.createElement('head');

  function el(tag, attrs, kids) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs || {})) {
      if (name === 'class') node.className = value;
      else if (name === 'html') node.innerHTML = value;
      else node.setAttribute(name, value);
    }
    for (const child of kids || []) {
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
  }

  function findAll(root, predicate) {
    const matches = [];
    function visit(node) {
      if (predicate(node)) matches.push(node);
      node.childNodes.forEach(visit);
    }
    visit(root);
    return matches;
  }

  return { document, el, findAll };
}

test('PCA single-select answer keys are balanced and not periodic', () => {
  const certifications = parseCertifications();
  const track = certifications.tracks.find(item => item.id === 'google-pca');
  const banks = [
    ...track.assessments.map(ref => certifications.assessmentsById[ref.id]),
    ...track.lessons.map(ref => certifications.lessonsByPath[ref.path].quiz),
  ];
  for (const bank of banks) {
    const key = bank.questions
      .filter(question => question.type !== 'multiple')
      .map(question => Array.isArray(question.correct) ? question.correct[0] : question.correct);
    const counts = [0, 1, 2, 3].map(position => key.filter(item => item === position).length);
    const label = bank.id || bank.lesson;
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, label);
    for (const period of [1, 2, 3, 4]) {
      assert.ok(key.some((position, index) => position !== key[index % period]), label + ': period ' + period);
    }
  }
});

test('PCA figures select the cheapest eligible option and react to independent limits', () => {
  const dom = createMcpTestDom();
  const controls = {};
  const figures = {};
  const window = {
    LF: {
      el(tag, attrs, children) {
        const node = dom.el(tag, attrs, children);
        node.classList = { toggle() {} };
        return node;
      },
      svgEl: dom.el,
      slider(state, key) {
        controls[key] = value => {
          state[key] = value;
          state._render();
        };
        return dom.el('input');
      },
      register(entries) { Object.assign(figures, entries); },
    },
  };
  const source = path.join(__dirname, 'figures-google-certifications.js');
  vm.runInNewContext(fs.readFileSync(source, 'utf8'), { window, document: dom.document });
  const pca = require('../certifications/google/tracks/pca.json');
  for (const lesson of pca.lessons) {
    const slug = path.basename(lesson.path);
    const fixture = require(path.join(__dirname, '..', lesson.path, 'outputs/decision.json'));
    const byCost = fixture.options.slice().sort((a, b) => a.monthly_usd - b.monthly_usd);
    const cheap = byCost[0];
    const expensive = byCost[byCost.length - 1];
    const eligible = byCost.find(option =>
      option.observation <= fixture.limit && option.monthly_usd <= fixture.monthly_budget_usd);
    const host = dom.el('div');
    figures['google-' + slug](host);
    const selected = () => dom.findAll(host, node => node.className === 'cf-status')[0].innerHTML.split('<small>')[0];
    const svg = dom.findAll(host, node => node.tagName === 'SVG')[0];
    const children = svg.childNodes.length;
    assert.equal(selected(), eligible ? eligible.name : 'No eligible design', slug);
    controls.budget(cheap.monthly_usd - 100);
    assert.equal(selected(), 'No eligible design', slug);
    controls.budget(cheap.monthly_usd);
    assert.equal(selected(), cheap.observation <= fixture.limit ? cheap.name : 'No eligible design', slug);
    controls.limit(cheap.observation);
    assert.equal(selected(), cheap.name, slug);
    controls.budget(expensive.monthly_usd);
    assert.equal(selected(), cheap.name, slug);
    assert.equal(svg.childNodes.length, children, slug);
  }
});

function loadMcpLabLogic() {
  const file = path.join(__dirname, 'figures-mcp.js');
  const source = fs.readFileSync(file, 'utf8');
  const registrationMarker = '\n  LF.register({';
  assert.ok(source.includes(registrationMarker), 'MCP lab registration marker is missing');
  const testExport = `
  window.__MCP_LAB_TEST_API = {
    contractScenarios: contractScenarios,
    transportScenarios: transportScenarios,
    requestScenarios: requestScenarios,
    dispatchScenarios: dispatchScenarios,
    conformanceScenarios: conformanceScenarios,
    reliabilityScenarios: reliabilityScenarios,
    admissionScenarios: admissionScenarios,
    primitiveScenarios: primitiveScenarios,
    retryScenarios: retryScenarios,
    driftScenarios: driftScenarios,
    mergeScenarios: mergeScenarios,
    boundaryScenarios: boundaryScenarios,
    taskScenarios: taskScenarios,
    appScenarios: appScenarios,
    poisonScenarios: poisonScenarios,
    oauthScenarios: oauthScenarios,
    jwksScenarios: jwksScenarios,
    evaluateContract: evaluateContract,
    evaluateTransport: evaluateTransport,
    evaluateRequestScenario: evaluateRequestScenario,
    evaluateDispatch: evaluateDispatch,
    evaluateConformance: evaluateConformance,
    evaluateReliability: evaluateReliability,
    evaluateAdmission: evaluateAdmission,
    evaluatePrimitive: evaluatePrimitive,
    evaluateRetry: evaluateRetry,
    evaluateDrift: evaluateDrift,
    evaluateMerge: evaluateMerge,
    evaluateBoundary: evaluateBoundary,
    evaluateTask: evaluateTask,
    evaluateApp: evaluateApp,
    evaluatePoison: evaluatePoison,
    evaluateOAuth: evaluateOAuth,
    evaluateJwks: evaluateJwks
  };
`;
  const dom = createMcpTestDom();
  const registrations = {};
  const context = {
    window: {
      LF: {
        el: dom.el,
        register(entries) {
          Object.assign(registrations, entries);
        },
      },
    },
    document: dom.document,
  };
  vm.runInNewContext(
    source.replace(registrationMarker, testExport + registrationMarker),
    context,
    { filename: file }
  );
  return {
    ...context.window.__MCP_LAB_TEST_API,
    registeredFigureIds: Object.keys(registrations).sort(),
    document: dom.document,
    renderFigure(id) {
      const host = dom.document.createElement('div');
      assert.equal(typeof registrations[id], 'function', `missing renderer for ${id}`);
      registrations[id](host);
      return host;
    },
    findAll: dom.findAll,
  };
}

function plainMcpValue(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadProgressRuntime(seed = {}) {
  const storage = new Map(Object.entries(seed));
  const localStorage = {
    getItem(key) { return storage.has(key) ? storage.get(key) : null; },
    setItem(key, value) { storage.set(key, String(value)); },
    removeItem(key) { storage.delete(key); },
  };
  const context = {
    localStorage,
    window: { addEventListener() {} },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, 'progress.js'), 'utf8'),
    context,
    { filename: path.join(__dirname, 'progress.js') }
  );
  return { api: context.window.AIFSProgress, storage };
}

function loadFigureRuntime({ reducedMotion = false } = {}) {
  let nextFrame = 0;
  let cancelledFrames = 0;
  const scheduledFrames = new Map();
  const windowListeners = {};

  function element(tagName) {
    const listeners = {};
    const node = {
      tagName,
      id: '',
      className: '',
      textContent: '',
      disabled: false,
      hidden: false,
      dataset: {},
      style: {},
      attributes: {},
      children: [],
      parentNode: null,
      setAttribute(name, value) {
        this.attributes[name] = String(value);
        if (name === 'id') this.id = String(value);
        if (name === 'class') this.className = String(value);
      },
      getAttribute(name) { return this.attributes[name] || null; },
      removeAttribute(name) { delete this.attributes[name]; },
      appendChild(child) {
        child.parentNode = this;
        this.children.push(child);
        return child;
      },
      insertBefore(child, before) {
        child.parentNode = this;
        const index = before ? this.children.indexOf(before) : -1;
        if (index >= 0) this.children.splice(index, 0, child);
        else this.children.push(child);
        return child;
      },
      removeChild(child) {
        const index = this.children.indexOf(child);
        if (index >= 0) this.children.splice(index, 1);
        child.parentNode = null;
        return child;
      },
      addEventListener(type, handler) { listeners[type] = handler; },
      removeEventListener(type) { delete listeners[type]; },
      click() { if (listeners.click) listeners.click({ target: this }); },
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
    Object.defineProperty(node, 'firstChild', {
      get() { return this.children.length ? this.children[0] : null; },
    });
    node.classList = {
      add(name) {
        const names = new Set(node.className.split(/\s+/).filter(Boolean));
        names.add(name);
        node.className = [...names].join(' ');
      },
      remove(name) {
        node.className = node.className.split(/\s+/).filter(value => value && value !== name).join(' ');
      },
      contains(name) { return node.className.split(/\s+/).includes(name); },
      toggle(name, force) {
        if (force) this.add(name);
        else this.remove(name);
      },
    };
    return node;
  }

  const head = element('head');
  const document = {
    hidden: false,
    head,
    createElement: element,
    createElementNS(_namespace, tagName) { return element(tagName); },
    createTextNode(text) { return { textContent: String(text), parentNode: null }; },
    getElementById(id) { return head.children.find(child => child.id === id) || null; },
    addEventListener() {},
    removeEventListener() {},
  };
  const window = {
    document,
    matchMedia() { return { matches: reducedMotion }; },
    requestAnimationFrame(callback) {
      const id = ++nextFrame;
      scheduledFrames.set(id, callback);
      return id;
    },
    cancelAnimationFrame(id) {
      if (scheduledFrames.delete(id)) cancelledFrames++;
    },
    addEventListener(type, handler) { windowListeners[type] = handler; },
    removeEventListener(type) { delete windowListeners[type]; },
  };
  const context = {
    console,
    document,
    performance: { now() { return 0; } },
    window,
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, 'lesson-figures.js'), 'utf8'),
    context,
    { filename: path.join(__dirname, 'lesson-figures.js') }
  );
  return {
    window,
    element,
    scheduledFrames,
    dispatchWindow(type) { if (windowListeners[type]) windowListeners[type](); },
    cancelledFrames() { return cancelledFrames; },
  };
}

function loadLearningPathProgressRuntime(storage) {
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const match = lessonHtml.match(/<script id="learningPathProgressRuntime">([\s\S]*?)<\/script>/);
  assert.ok(match, 'lesson reader is missing the learning-path progress runtime');
  const context = { window: { localStorage: storage } };
  vm.runInNewContext(match[1], context, { filename: 'lesson.html#learningPathProgressRuntime' });
  return context.window.AIFSLearningPathProgress;
}

function createMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
    value(key) {
      return values.get(key);
    },
  };
}

function writeMarkdown(file, { name, description, version }) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    '---',
    `name: ${name}`,
    `description: ${description}`,
    `version: ${version}`,
    'license: MIT',
    'tags: [skills, testing]',
    '---',
    '',
    `# ${name}`,
    '',
  ].join('\n'));
}

test('shared site asset families use the expected cache keys on every page', () => {
  const release = '20260822a';
  const styleRelease = '20261208a';
  const navigationRelease = '20261207a';
  const narrationRelease = '20260829a';
  const homepageRelease = '20261212a';
  const pages = [
    'about.html',
    'assessment.html',
    'catalog.html',
    'certification.html',
    'certifications.html',
    'contact.html',
    'developer.html',
    'glossary.html',
    'index.html',
    'lesson.html',
    'roadmap.html',
    'privacy.html',
    'sponsors.html',
  ];
  const sourceFor = page => fs.readFileSync(path.join(__dirname, page), 'utf8');
  const versionFor = (source, asset) => {
    const escaped = asset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = source.match(new RegExp(`${escaped}\\?v=([a-z0-9.-]+)`, 'i'));
    assert.ok(match, `${asset} is missing a cache key`);
    return match[1];
  };

  for (const page of pages) {
    const source = sourceFor(page);
    assert.equal(versionFor(source, 'style.css'), styleRelease, `${page} has stale style.css`);
    assert.equal(versionFor(source, 'progress.js'), release, `${page} has stale progress.js`);
  }

  for (const page of fs.readdirSync(__dirname).filter(name => name.endsWith('.html'))) {
    const source = sourceFor(page);
    if (source.includes('header.js')) {
      assert.equal(versionFor(source, 'header.js'), navigationRelease, `${page} has stale header.js`);
    }
  }

  for (const asset of ['app.js', 'descent.js', 'course-home.css']) {
    assert.equal(versionFor(sourceFor('index.html'), asset), homepageRelease);
  }
  assert.equal(versionFor(sourceFor('roadmap.html'), 'roadmap.css'), release);
  assert.equal(versionFor(sourceFor('roadmap.html'), 'roadmap.js'), release);
  assert.match(
    fs.readFileSync(path.join(__dirname, 'header.js'), 'utf8'),
    new RegExp(`NARRATION_VERSION = '${narrationRelease}'`)
  );
});

test('AWS shared-core lessons keep their own order without an explicit track', () => {
  const certs = parseCertifications();
  const aws = certs.programs.find(program => program.id === 'aws-certifications');
  const devops = certs.tracks.find(track => track.id === 'aws-dop-c02');
  const lessonPath = 'certifications/aws/lessons/05-teardown-and-evidence';
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const initialize = lessonHtml.match(/^      function initializeLessonData\(\) \{[\s\S]*?^      \}/m);
  assert.ok(initialize);

  function neighbors(requestedTrackId) {
    const context = {
      lessonPath,
      requestedTrackId,
      originatingTrackId: '',
      flatLessons: [],
      document: { documentElement: {}, getElementById: () => null },
      certificationData: () => certs,
      findCertificationTrack: id => certs.tracks.find(track => track.id === id),
      certificationTrackContains: (track, lesson) => track.lessons.some(ref => ref.path === lesson),
      certificationRefPath: ref => typeof ref === 'string' ? ref : ref.path,
      syncCertificationQuizProgressVersion: () => {},
    };
    vm.runInNewContext(initialize[0] + '\ninitializeLessonData();', context);
    return context.flatLessons.slice(context.currentLessonIndex - 1, context.currentLessonIndex + 2).map(lesson => lesson.path);
  }

  const coreIndex = aws.sharedLessons.indexOf(lessonPath);
  assert.deepEqual(neighbors(''), aws.sharedLessons.slice(coreIndex - 1, coreIndex + 2));
  const devopsIndex = devops.lessons.findIndex(ref => ref.path === lessonPath);
  assert.deepEqual(neighbors(devops.id), devops.lessons.slice(devopsIndex - 1, devopsIndex + 2).map(ref => ref.path));
});

test('AWS DevOps answer positions do not repeat a fixed cycle', () => {
  const root = path.resolve(__dirname, '..');
  const track = parseCertifications().tracks.find(entry => entry.id === 'aws-dop-c02');
  const banks = [
    ...track.assessments.map(entry => entry.path),
    ...track.lessons.filter(entry => /\/2[23]\d-/.test(entry.path)).map(entry => entry.path + '/quiz.json'),
  ];
  assert.equal(banks.length, 16);
  for (const bank of banks) {
    const { questions } = JSON.parse(fs.readFileSync(path.join(root, bank), 'utf8'));
    for (const size of [1, 2]) {
      const keys = questions.map(question => [question.correct].flat()).filter(key => key.length === size).map(String);
      if (!keys.length) continue;
      const period = size === 1 ? 4 : 6;
      assert.ok(keys.slice(period).some((key, i) => key !== keys[i]), `${bank} repeats its first ${period} answer positions`);
    }
  }
});

test('build-time SEO manifests cover every readable lesson and expose canonical no-JavaScript discovery links', () => {
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const phases = parseReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), roadmap);
  const learningPaths = parseLearningPaths(root, phases);
  const certifications = parseCertifications();
  const { lessonManifest, certificationManifest } = buildSeoManifests(phases, certifications, learningPaths);
  const expectedCoursePaths = phases.flatMap(phase => phase.lessons.map(lesson => {
    const match = lesson.url && lesson.url.match(/(phases\/[^/?#]+\/[^/?#]+)/);
    if (!match || !fs.existsSync(path.join(root, match[1], 'docs', 'en.md'))) return null;
    return match[1];
  }).filter(Boolean));
  const expectedCertificationPaths = Object.keys(certifications.lessonsByPath);
  const expectedPaths = expectedCoursePaths.concat(expectedCertificationPaths).sort();

  assert.equal(lessonManifest.version, 1);
  assert.deepEqual(
    lessonManifest.certificationTrackIds,
    certifications.tracks.map(track => track.id).sort()
  );
  assert.deepEqual(Object.keys(lessonManifest.lessons).sort(), expectedPaths);
  assert.equal(certificationManifest.version, 1);
  assert.deepEqual(
    certifications.programs.map(program => program.id).sort(),
    ['aws-certifications', 'claude-certifications', 'google-certifications', 'mcpa-certification']
  );
  const programsById = new Map(certifications.programs.map(program => [program.id, program]));
  const practitioner = certifications.tracks.find(track => track.id === 'aws-aif-c01');
  assert.ok(practitioner);
  assert.deepEqual(practitioner.domains.map(domain => domain.weight), [20, 24, 28, 14, 14]);
  assert.equal(practitioner.lessons.filter(lesson => lesson.required).length, 15);
  assert.match(practitioner.lessons.at(-1).path, /54-ai-practitioner-capstone$/);
  const securityControls = certifications.assessmentsById['aws-aif-c01-mock-01'].questions
    .find(question => question.id === 'aws-aif-c01-mock-01-015');
  assert.equal(securityControls.type, 'multiple');
  assert.deepEqual(new Set(securityControls.correct.map(index => securityControls.options[index])), new Set([
    'An authorization check on retrieval',
    'A sensitive-information filter',
  ]));
  const google = programsById.get('google-certifications');
  assert.equal(google.status, undefined);
  assert.equal(google.tutorSkillPath, 'skills/google-certification/SKILL.md');
  assert.ok(certifications.tracks.some(track => track.id === 'google-gai-l'));
  assert.ok(certifications.tracks.some(track => track.id === 'google-paa'));
  const ace = certifications.tracks.find(track => track.id === 'google-ace');
  assert.ok(ace);
  assert.deepEqual(ace.domains.map(domain => domain.weight), [20, 30, 30, 20]);
  assert.equal(ace.lessons.filter(lesson => lesson.required).length, 7);
  assert.match(ace.lessons.at(-1).path, /46-cloud-run-mcp-service-capstone$/);
  const saa = certifications.tracks.find(track => track.id === 'aws-saa-c03');
  assert.equal(saa.programId, 'aws-certifications');
  assert.deepEqual(saa.domains.map(domain => domain.weight), [30, 26, 24, 20]);
  assert.equal(saa.lessons.length, 29);
  assert.match(saa.lessons.at(-1).path, /121-mcp-service-capstone$/);
  const saaMock = certifications.assessmentsById['aws-saa-c03-mock-01'];
  assert.equal(saaMock.timeLimitMinutes, 130);
  for (const question of saaMock.questions.filter(question => question.type === 'multiple')) {
    assert.ok(question.options.length >= 5, question.id);
  }
  assert.deepEqual(
    saa.domains.map(domain => saaMock.questions.filter(question => question.domain === domain.id).length),
    [20, 16, 16, 13]
  );
  const saaBanks = [
    saaMock.questions,
    certifications.assessmentsById['aws-saa-c03-diagnostic'].questions,
    ...saa.lessons.filter(lesson => /\/1\d\d-/.test(lesson.path))
      .map(lesson => certifications.lessonsByPath[lesson.path].quiz.questions),
  ];
  for (const questions of saaBanks) {
    const singles = questions.map(question => [question.correct].flat())
      .filter(indices => indices.length === 1).map(indices => indices[0]);
    const counts = [0, 1, 2, 3].map(index => singles.filter(answer => answer === index).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
    assert.ok(singles.slice(4).some((answer, index) => answer !== singles[index]), 'answer positions repeat every four questions');
  }
  const devops = certifications.tracks.find(track => track.id === 'aws-dop-c02');
  assert.ok(devops);
  assert.equal(devops.programId, 'aws-certifications');
  assert.deepEqual(devops.domains.map(domain => domain.weight), [22, 17, 15, 15, 14, 17]);
  assert.equal(devops.exam.guideVersion, '1.6');
  assert.equal(devops.lessons.filter(lesson => lesson.required).length, 21);
  assert.match(devops.lessons.at(-1).path, /233-devops-release-capstone$/);
  assert.equal(expectedCertificationPaths.filter(lessonPath => lessonPath.startsWith('certifications/google/lessons/')).length, 69);
  const pca = certifications.tracks.find(track => track.id === 'google-pca');
  assert.equal(pca.exam.questionCount, '50–60');
  assert.deepEqual(pca.lessons.map(ref => ref.path.split('/').at(-1).slice(0, 2)), ['60', '61', '62', '63', '64', '65', '66']);
  assert.deepEqual(pca.domains.map(domain => domain.weight), [25, 17.5, 17.5, 15, 12.5, 12.5]);
  const pcaMock = certifications.assessmentsById['google-pca-mock-01'];
  assert.equal(pcaMock.questions.length, 56);
  assert.equal(pcaMock.timeLimitMinutes, 120);
  for (const caseName of ['Alder Cold Chain', 'Bramble Transit']) {
    assert.equal(pcaMock.questions.filter(question => question.prompt.startsWith(caseName + ':')).length, 7);
  }
  const cloudOps = certifications.tracks.find(track => track.id === 'aws-soa-c03');
  assert.ok(cloudOps);
  assert.deepEqual(cloudOps.domains.map(domain => domain.weight), [22, 22, 22, 16, 18]);
  assert.equal(cloudOps.lessons.filter(lesson => lesson.required).length, 12);
  assert.match(cloudOps.lessons.at(-1).path, /219-cloudops-incident-capstone$/);
  assert.equal(certifications.assessmentsById['aws-soa-c03-mock-01'].questions.length, 65);
  const pmle = certifications.tracks.find(track => track.id === 'google-pmle');
  assert.ok(pmle);
  assert.deepEqual(pmle.domains.map(domain => domain.weight), [13, 16, 21, 20, 18, 13]);
  assert.equal(pmle.lessons.filter(lesson => lesson.required).length, 8);
  assert.match(pmle.lessons.at(-1).path, /87-ml-release-capstone$/);
  const googleDevOps = certifications.tracks.find(track => track.id === 'google-devops');
  assert.ok(googleDevOps);
  assert.deepEqual(googleDevOps.domains.map(domain => domain.weight), [18, 30, 18, 22, 12]);
  assert.equal(googleDevOps.lessons.filter(lesson => lesson.required).length, 7);
  assert.match(googleDevOps.lessons.at(-1).path, /119-devops-release-capstone$/);
  const pde = certifications.tracks.find(track => track.id === 'google-pde');
  assert.ok(pde);
  assert.deepEqual(pde.domains.map(domain => domain.weight), [22, 25, 20, 15, 18]);
  assert.equal(pde.lessons.filter(lesson => lesson.required).length, 10);
  assert.match(pde.lessons.at(-1).path, /139-data-platform-capstone$/);
  for (const lesson of pde.lessons.filter(lesson => lesson.required)) {
    const quiz = JSON.parse(fs.readFileSync(path.join(root, lesson.path, 'quiz.json'), 'utf8'));
    const positions = quiz.questions.map(question => question.correct);
    assert.ok(positions.slice(4).some((position, index) => position !== positions[index]), lesson.path);
  }
  assert.equal(certifications.assessmentsById['google-pde-diagnostic'].questions.length, 12);
  assert.equal(certifications.assessmentsById['google-pde-mock-01'].questions.length, 50);
  for (const id of ['google-pde-diagnostic', 'google-pde-mock-01']) {
    const positions = certifications.assessmentsById[id].questions
      .filter(question => question.correct.length === 1)
      .map(question => question.correct[0]);
    assert.ok(positions.slice(4).some((position, index) => position !== positions[index]), id);
  }
  for (const track of certifications.tracks) assert.ok(programsById.has(track.programId), `${track.id} has no program`);
  for (const lesson of Object.values(certifications.lessonsByPath)) {
    assert.ok(programsById.has(lesson.programId), `${lesson.path} has no program`);
    assert.ok(lesson.path.startsWith(`${programsById.get(lesson.programId).directory}/lessons/`));
  }
  assert.ok(certifications.tracks.some(track => track.id === 'mcpa-f'));
  const sap = certifications.tracks.find(track => track.id === 'aws-sap-c03');
  assert.ok(sap);
  assert.deepEqual(sap.domains.map(domain => domain.weight), [25, 25, 15, 15, 20]);
  assert.deepEqual(sap.assessments.map(assessment => assessment.questionCount), [15, 75]);
  for (const assessment of sap.assessments) {
    const positions = certifications.assessmentsById[assessment.id].questions
      .filter(question => question.type === 'single')
      .map(question => question.correct[0]);
    assert.ok(positions.some((position, index) => index >= 4 && position !== positions[index - 4]),
      `${assessment.id} repeats a four-position answer cycle`);
  }
  assert.match(sap.lessons.at(-1).path, /167-solution-architecture-packet$/);
  assert.ok(expectedCertificationPaths.some(lessonPath => lessonPath.startsWith('certifications/mcpa/lessons/')));
  assert.equal(Object.keys(certificationManifest.tracks).length, certifications.tracks.length);

  function inspectKeys(value) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      assert.ok(!['quiz', 'questions', 'correct', 'options', 'answerKey'].includes(key), `SEO manifest leaked ${key}`);
      inspectKeys(child);
    }
  }
  inspectKeys(lessonManifest);

  const lessonEntries = Object.values(lessonManifest.lessons);
  assert.equal(new Set(lessonEntries.map(entry => entry.seoTitle)).size, lessonEntries.length);
  const visionTransformerEntries = [
    lessonManifest.lessons['phases/04-computer-vision/14-vision-transformers'],
    lessonManifest.lessons['phases/07-transformers-deep-dive/09-vision-transformers'],
  ];
  assert.ok(visionTransformerEntries.every(entry => entry.title === 'Vision Transformers (ViT)'));
  assert.equal(new Set(visionTransformerEntries.map(entry => entry.seoTitle)).size, 2);
  assert.match(visionTransformerEntries[0].seoTitle, /Computer Vision/);
  assert.match(visionTransformerEntries[1].seoTitle, /Transformers Deep Dive/);

  const expectedLearningPathIds = new Map();
  for (const learningPath of learningPaths) {
    for (const lesson of learningPath.lessons.concat(learningPath.optionalLessons)) {
      const ids = expectedLearningPathIds.get(lesson.path) || [];
      ids.push(learningPath.id);
      expectedLearningPathIds.set(lesson.path, ids);
    }
  }
  const expectedFromTrackIds = new Map();
  for (const track of certifications.tracks) {
    for (const lesson of track.lessons) {
      if (lesson.path.startsWith('certifications/')) continue;
      const ids = expectedFromTrackIds.get(lesson.path) || [];
      ids.push(track.id);
      expectedFromTrackIds.set(lesson.path, ids);
    }
  }

  for (const [lessonPath, entry] of Object.entries(lessonManifest.lessons)) {
    assert.equal(entry.path, lessonPath);
    const expectedKeys = ['path', 'title', 'seoTitle', 'description', 'excerpt'];
    for (const optional of ['learningResourceType', 'timeRequired', 'teaches']) if (optional in entry) expectedKeys.push(optional);
    if ('timeRequired' in entry) assert.match(entry.timeRequired, /^PT(?=\d)(?:\d{1,3}H)?(?:\d{1,4}M)?$/);
    if ('teaches' in entry) assert.ok(entry.teaches.length >= 1 && entry.teaches.length <= 8 && entry.teaches.every(item => item && item.length <= 200));
    expectedKeys.push('context', 'previous', 'next');
    const facts = lessonFacts(fs.readFileSync(path.join(__dirname, '..', lessonPath, 'docs', 'en.md'), 'utf8'));
    for (const optional of ['learningResourceType', 'timeRequired', 'teaches']) assert.deepEqual(entry[optional], facts[optional], `${lessonPath} ${optional}`);
    if (entry.context.kind === 'certification') expectedKeys.push('navigationByTrack');
    expectedKeys.push('learningPathIds');
    expectedKeys.push('fromTrackIds');
    expectedKeys.push('sourceUrl', 'canonicalUrl');
    assert.deepEqual(
      Object.keys(entry),
      expectedKeys
    );
    assert.ok(entry.title && entry.seoTitle && entry.description && entry.excerpt);
    assert.ok(entry.seoTitle.length <= 60);
    assert.ok(entry.description.length <= 160);
    assert.ok(entry.excerpt.split(/\s+/).length <= 220);
    assert.match(entry.canonicalUrl, entry.context.kind === 'course'
      ? /^https:\/\/aiengineeringfromscratch\.com\/learn\/[a-z0-9-]+\/[a-z0-9-]+$/
      : /^https:\/\/aiengineeringfromscratch\.com\/lesson\?path=/);
    assert.doesNotMatch(entry.canonicalUrl, /lesson\.html|[&?](?:track|learningPath)=/);
    assert.match(entry.sourceUrl, /^https:\/\/github\.com\/rohitg00\/ai-engineering-from-scratch\//);
    assert.ok(['course', 'certification'].includes(entry.context.kind));
    assert.deepEqual(entry.learningPathIds, (expectedLearningPathIds.get(lessonPath) || []).sort());
    assert.deepEqual(entry.fromTrackIds, (expectedFromTrackIds.get(lessonPath) || []).sort());
    for (const neighbor of [entry.previous, entry.next]) {
      if (!neighbor) continue;
      assert.deepEqual(Object.keys(neighbor), ['path', 'title', 'canonicalUrl']);
      assert.equal(neighbor.canonicalUrl, lessonManifest.lessons[neighbor.path].canonicalUrl);
    }
    if (entry.context.kind === 'certification') {
      assert.deepEqual(
        Object.keys(entry.navigationByTrack).sort(),
        [...new Set(entry.context.trackIds)].sort()
      );
      for (const navigation of Object.values(entry.navigationByTrack)) {
        for (const neighbor of [navigation.previous, navigation.next]) {
          if (!neighbor) continue;
          assert.deepEqual(Object.keys(neighbor), ['path', 'title', 'canonicalUrl']);
          assert.equal(neighbor.canonicalUrl, lessonManifest.lessons[neighbor.path].canonicalUrl);
        }
      }
    }
  }

  const trackEntries = Object.values(certificationManifest.tracks);
  for (const field of ['title', 'description', 'excerpt', 'canonicalUrl']) {
    assert.equal(new Set(trackEntries.map(track => track[field])).size, trackEntries.length, `track ${field} values are not unique`);
  }
  for (const track of trackEntries) {
    assert.ok(track.seoTitle.length <= 60);
    assert.ok(track.description.length <= 160);
    assert.ok(track.excerpt.split(/\s+/).length <= 220);
    assert.match(track.canonicalUrl, /^https:\/\/aiengineeringfromscratch\.com\/certification\?id=/);
    assert.doesNotMatch(track.canonicalUrl, /certification\.html/);
    assert.ok(track.lessons.length > 0);
    for (const lesson of track.lessons) {
      assert.equal(lesson.canonicalUrl, lessonManifest.lessons[lesson.path].canonicalUrl);
    }
  }

  const catalogDiscovery = renderCatalogDiscovery(phases, lessonManifest);
  const certificationDiscovery = renderCertificationDiscovery(certifications, certificationManifest);
  assert.equal((catalogDiscovery.match(/href="lesson\?path=/g) || []).length, expectedCoursePaths.length);
  const phaseHubs = new Set(expectedCoursePaths.map(lessonPath => '/phase/' + lessonPath.split('/')[1].replace(/^\d+-/, '')));
  assert.deepEqual(new Set(Array.from(catalogDiscovery.matchAll(/data-generated-discovery="phase"><th[^>]*><a href="([^"]+)"/g), match => match[1])), phaseHubs);
  assert.equal((certificationDiscovery.match(/href="certification\?id=/g) || []).length, certifications.tracks.length);
  for (const track of certifications.tracks) {
    const card = certificationDiscovery.split(`href="certification?id=${encodeURIComponent(track.id)}"`)[1].split('</article>')[0];
    const links = Array.from(card.matchAll(/href="(lesson\?path=[^"]+)"/g), match => match[1]);
    const trackQuery = programsById.get(track.programId).sharedLessons?.length
      ? `&amp;track=${encodeURIComponent(track.id)}` : '';
    assert.deepEqual(links, certificationManifest.tracks[track.id].lessons.map(
      lesson => `lesson?path=${encodeURIComponent(lesson.path)}${trackQuery}`
    ), track.id);
  }
  assert.equal(
    (certificationDiscovery.match(/data-generated-discovery="certification-program"/g) || []).length,
    certifications.programs.length
  );
  for (const program of certifications.programs) {
    assert.ok(certificationDiscovery.includes(program.learnerGuidePath), `${program.id} discovery lacks its learner guide`);
  }
  const awsDiscovery = certificationDiscovery.split('id="certProgram-aws-certifications"')[1].split('</section>')[0];
  const awsFoundations = programsById.get('aws-certifications').sharedLessons;
  const bareFoundations = awsDiscovery.split('<h3>Shared foundations</h3>')[1].split('</ol>')[0];
  for (const lessonPath of awsFoundations) {
    assert.ok(bareFoundations.includes('href="lesson?path=' + encodeURIComponent(lessonPath) + '"'), lessonPath);
  }
  const lastSaaFoundation = lessonManifest.lessons[awsFoundations[5]];
  assert.equal(lastSaaFoundation.next.path, awsFoundations[6]);
  assert.equal(lastSaaFoundation.navigationByTrack['aws-saa-c03'].next.path, awsFoundations[9]);
  const saaRoute = certifications.tracks.find(track => track.id === 'aws-saa-c03').lessons;
  for (const { path: lessonPath } of saaRoute) {
    assert.ok(awsDiscovery.includes('href="lesson?path=' + encodeURIComponent(lessonPath) + '&amp;track=aws-saa-c03"'), lessonPath);
  }
  const firstSaaLesson = lessonManifest.lessons[saaRoute[7].path];
  const priorSaaLesson = firstSaaLesson.navigationByTrack['aws-saa-c03'].previous;
  assert.equal(priorSaaLesson.path, awsFoundations[9]);
  assert.equal(lessonManifest.lessons[priorSaaLesson.path].navigationByTrack['aws-saa-c03'].next.path, firstSaaLesson.path);
  const aipTrack = certifications.tracks.find(track => track.id === 'aws-aip');
  assert.equal(aipTrack.lessons.length, 40);
  assert.equal(lastSaaFoundation.navigationByTrack[aipTrack.id].next.path, awsFoundations[6]);
  assert.match(awsDiscovery, /href="certification\?id=aws-aip"/);
  for (const { path: lessonPath } of aipTrack.lessons) {
    assert.ok(awsDiscovery.includes('href="lesson?path=' + encodeURIComponent(lessonPath) + '&amp;track=aws-aip"'), lessonPath);
  }
  const googleDiscovery = certificationDiscovery.split('id="certProgram-google-certifications"')[1].split('</section>')[0];
  assert.match(googleDiscovery, /Generative AI Leader/);
  assert.match(googleDiscovery, /skills\/google-certification\/SKILL\.md/);
  assert.match(googleDiscovery, /href="certification\?id=google-gai-l"/);
  assert.match(googleDiscovery, /href="certification\?id=google-ace"/);
  assert.match(googleDiscovery, /href="certification\?id=google-pca"/);
  assert.match(googleDiscovery, /href="certification\?id=google-pmle"/);
  assert.match(googleDiscovery, /href="certification\?id=google-devops"/);
  assert.match(googleDiscovery, /href="certification\?id=google-pde"/);
  assert.ok((certificationDiscovery.match(/href="lesson\?path=/g) || []).length >= expectedCertificationPaths.length);
  assert.doesNotMatch(catalogDiscovery + certificationDiscovery, /(?:lesson|certification)\.html\?/);

  for (const file of ['index.html', 'roadmap.html']) {
    const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
    const description = source.match(/<meta name="description" content="([^"]+)">/);
    assert.ok(description, `${file} lacks a meta description`);
    assert.ok(description[1].length <= 160, `${file} meta description exceeds 160 characters`);
  }

  const longDocument = lessonDocumentSeo(
    '# A Deliberately Long Lesson Title for Search Metadata Validation\n\n' +
    '> A compact hook that needs supporting prose before it can describe the lesson well.\n\n' +
    '## The mechanism\n\n' +
    Array.from({ length: 260 }, (_, index) => `evidence${index + 1}`).join(' '),
    'Fallback title'
  );
  assert.ok(longDocument.seoTitle.length <= 60);
  assert.ok(longDocument.description.length >= 120 && longDocument.description.length <= 160);
  assert.ok(longDocument.sourceWordCount >= 180);
  assert.ok(longDocument.excerpt.split(/\s+/).length >= 180);
  assert.ok(longDocument.excerpt.split(/\s+/).length <= 220);
});

test('site discovery emits one bundle linked to SKILL.md and preserves flat records', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-site-artifacts-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const outputs = path.join(root, 'phases', '14-agent-engineering', '22-skill-runtime', 'outputs');
  const flat = path.join(outputs, 'skill-flat-reviewer.md');
  writeMarkdown(flat, {
    name: 'flat-reviewer',
    description: 'Review a flat artifact.',
    version: '1.0.0',
  });
  const bundle = path.join(outputs, 'release-gate');
  writeMarkdown(path.join(bundle, 'SKILL.md'), {
    name: 'release-gate',
    description: 'Gate a release.',
    version: '2.1.0',
  });
  writeMarkdown(path.join(bundle, 'references', 'guide.md'), {
    name: 'nested-guide',
    description: 'Not a second artifact.',
    version: '1.0.0',
  });
  fs.mkdirSync(path.join(bundle, 'scripts'));
  fs.writeFileSync(path.join(bundle, 'scripts', 'check.py'), "print('ok')\n");

  const artifacts = discoverArtifacts(root);

  assert.equal(artifacts.length, 2);
  assert.deepEqual(artifacts[0], {
    kind: 'skill',
    name: 'flat-reviewer',
    description: 'Review a flat artifact.',
    tags: ['skills', 'testing'],
    phase: 14,
    lesson: 22,
    lessonPath: 'phases/14-agent-engineering/22-skill-runtime',
    file: 'phases/14-agent-engineering/22-skill-runtime/outputs/skill-flat-reviewer.md',
  });
  assert.deepEqual(artifacts[1], {
    kind: 'skill',
    name: 'release-gate',
    description: 'Gate a release.',
    tags: ['skills', 'testing'],
    version: '2.1.0',
    license: 'MIT',
    phase: 14,
    lesson: 22,
    lessonPath: 'phases/14-agent-engineering/22-skill-runtime',
    file: 'phases/14-agent-engineering/22-skill-runtime/outputs/release-gate/SKILL.md',
    bundle: true,
    bundlePath: 'phases/14-agent-engineering/22-skill-runtime/outputs/release-gate',
    files: ['SKILL.md', 'references/guide.md', 'scripts/check.py'],
  });
});

test('site discovery rejects bundle symlinks instead of following escapes', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-site-artifacts-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bundle = path.join(
    root,
    'phases',
    '14-agent-engineering',
    '22-skill-runtime',
    'outputs',
    'release-gate'
  );
  writeMarkdown(path.join(bundle, 'SKILL.md'), {
    name: 'release-gate',
    description: 'Gate a release.',
    version: '2.1.0',
  });
  const outside = path.join(root, 'private.txt');
  fs.writeFileSync(outside, 'do not read\n');
  fs.mkdirSync(path.join(bundle, 'references'));
  fs.symlinkSync(outside, path.join(bundle, 'references', 'private.txt'));

  assert.throws(
    () => discoverArtifacts(root),
    /Skill bundle contains a symlink/
  );
});

test('site discovery rejects a bundle reached through an escaping parent symlink', t => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-site-artifacts-'));
  t.after(() => fs.rmSync(tempRoot, { recursive: true, force: true }));
  const root = path.join(tempRoot, 'workspace');
  const lesson = path.join(root, 'phases', '14-agent-engineering', '22-skill-runtime');
  fs.mkdirSync(lesson, { recursive: true });
  const outsideOutputs = path.join(tempRoot, 'outside-outputs');
  writeMarkdown(path.join(outsideOutputs, 'release-gate', 'SKILL.md'), {
    name: 'release-gate',
    description: 'Gate a release.',
    version: '2.1.0',
  });
  writeMarkdown(path.join(outsideOutputs, 'skill-leaked-reviewer.md'), {
    name: 'leaked-reviewer',
    description: 'This flat artifact must never be ingested.',
    version: '1.0.0',
  });
  fs.symlinkSync(outsideOutputs, path.join(lesson, 'outputs'), 'dir');

  assert.throws(
    () => discoverArtifacts(root),
    /Lesson outputs escapes the repository/
  );
});

test('site discovery rejects an in-repository outputs directory symlink', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-site-artifacts-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const lesson = path.join(root, 'phases', '14-agent-engineering', '22-skill-runtime');
  const sharedOutputs = path.join(root, 'shared-outputs');
  fs.mkdirSync(lesson, { recursive: true });
  writeMarkdown(path.join(sharedOutputs, 'skill-shared-reviewer.md'), {
    name: 'shared-reviewer',
    description: 'This artifact is in the repository but behind a symlink.',
    version: '1.0.0',
  });
  fs.symlinkSync(sharedOutputs, path.join(lesson, 'outputs'), 'dir');

  assert.throws(
    () => discoverArtifacts(root),
    /Lesson outputs must be a regular directory/
  );
});

test('lesson output merging preserves bundle identity and unmatched live files', () => {
  const source = loadContentSource();
  const lesson = 'phases/13-agent-development/22-skill-runtime';
  const outputs = `${lesson}/outputs`;
  const liveReport = {
    name: 'report.json',
    path: `${outputs}/report.json`,
  };
  const live = [
    { name: 'skill-flat-reviewer.md', path: `${outputs}/skill-flat-reviewer.md` },
    { name: 'release-gate', path: `${outputs}/release-gate`, type: 'dir' },
    liveReport,
  ];
  const flat = {
    kind: 'skill',
    name: 'flat-reviewer',
    lessonPath: lesson,
    file: `${outputs}/skill-flat-reviewer.md`,
  };
  const bundle = {
    kind: 'skill',
    name: 'release-gate',
    lessonPath: lesson,
    file: `${outputs}/release-gate/SKILL.md`,
    bundle: true,
    bundlePath: `${outputs}/release-gate`,
    files: ['SKILL.md', 'references/guide.md', 'scripts/check.py'],
  };
  const artifacts = [
    flat,
    bundle,
    { kind: 'mission', name: 'mission', lessonPath: lesson, file: `${lesson}/mission.md` },
    {
      kind: 'skill',
      name: 'other-lesson',
      lessonPath: 'phases/13-agent-development/24-other',
      file: 'phases/13-agent-development/24-other/outputs/other/SKILL.md',
    },
  ];

  const merged = source.mergeLessonOutputs(lesson, live, artifacts);
  assert.equal(merged.length, 3);
  assert.equal(merged[0], flat);
  assert.equal(merged[1], bundle);
  assert.equal(merged[2], liveReport);
  assert.equal(merged[1].files, bundle.files);
  assert.deepEqual(Array.from(merged, entry => entry.name), [
    'flat-reviewer',
    'release-gate',
    'report.json',
  ]);

  const withoutDirectoryListing = source.mergeLessonOutputs(lesson, [], artifacts);
  assert.equal(withoutDirectoryListing.length, 2);
  assert.equal(withoutDirectoryListing[0], flat);
  assert.equal(withoutDirectoryListing[1], bundle);
});

test('remote content source rejects dot-segment repositories and revisions', () => {
  const invalid = loadContentSource({
    source: { owner: 'example-owner', repo: '..', revision: 'release/../private' },
    ref: 'preview/ref',
  });
  assert.equal(
    invalid.rawRepoUrl('phases/00-setup-and-tooling/01-dev-environment/docs/en.md'),
    'https://raw.githubusercontent.com/example-owner/ai-engineering-from-scratch/preview/ref/phases/00-setup-and-tooling/01-dev-environment/docs/en.md'
  );

  const invalidFallback = loadContentSource({
    source: { owner: 'example-owner', repo: 'course', revision: 'a/../b' },
    ref: '../main',
  });
  assert.equal(
    invalidFallback.rawRepoUrl('README.md'),
    'https://raw.githubusercontent.com/example-owner/course/main/README.md'
  );

  const valid = loadContentSource({
    source: { owner: 'example-owner', repo: 'course.repo', revision: 'feature/lesson-copy' },
  });
  assert.equal(
    valid.rawRepoUrl('README.md'),
    'https://raw.githubusercontent.com/example-owner/course.repo/feature/lesson-copy/README.md'
  );
});

test('learning path manifests preserve route order and use canonical lesson titles', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-learning-paths-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'learning-paths'), { recursive: true });
  fs.writeFileSync(path.join(root, 'learning-paths', 'agent-skills.json'), JSON.stringify({
    id: 'agent-skills',
    title: 'Agent Skills',
    summary: 'Build portable skills that agents can discover and invoke.',
    estimatedMinutes: 570,
    quickStart: {
      lessonPath: 'phases/13-tools-and-protocols/22-skills-and-agent-sdks',
      estimatedMinutes: 10,
      command: 'python3 code/main.py',
    },
    lessons: [
      {
        order: 1,
        path: 'phases/13-tools-and-protocols/22-skills-and-agent-sdks',
        title: 'Stale title',
        minutes: 90,
        group: 'core',
        checkpointEvidence: ['A real host invocation transcript.'],
      },
      {
        order: 2,
        path: 'phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure',
        prerequisitePaths: ['phases/13-tools-and-protocols/22-skills-and-agent-sdks'],
      },
    ],
    optionalLessons: [
      { path: 'phases/13-tools-and-protocols/23-capstone-tool-ecosystem' },
    ],
  }));
  const github = 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/';
  const phases = [{
    id: 13,
    name: 'Tools and Protocols',
    lessons: [
      { name: 'Skills and Agent SDKs', type: 'Build', lang: 'Python', url: github + 'phases/13-tools-and-protocols/22-skills-and-agent-sdks/' },
      { name: 'Tool Ecosystem Capstone', type: 'Capstone', lang: 'Python', url: github + 'phases/13-tools-and-protocols/23-capstone-tool-ecosystem/' },
      { name: 'Skill Discovery and Progressive Disclosure', type: 'Learn', lang: 'Python', url: github + 'phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure/' },
    ],
  }];

  const [learningPath] = parseLearningPaths(root, phases);

  assert.equal(learningPath.id, 'agent-skills');
  assert.deepEqual(learningPath.lessons.map(entry => entry.path), [
    'phases/13-tools-and-protocols/22-skills-and-agent-sdks',
    'phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure',
  ]);
  assert.deepEqual(learningPath.lessons.map(entry => entry.title), [
    'Skills and Agent SDKs',
    'Skill Discovery and Progressive Disclosure',
  ]);
  assert.equal(learningPath.lessons[0].required, true);
  assert.equal(learningPath.lessons[0].minutes, 90);
  assert.equal(learningPath.lessons[0].group, 'core');
  assert.deepEqual(learningPath.lessons[0].checkpointEvidence, ['A real host invocation transcript.']);
  assert.equal(learningPath.quickStart.estimatedMinutes, 10);
  assert.equal(learningPath.quickStart.command, 'python3 code/main.py');
  assert.deepEqual(learningPath.lessons[1].prerequisitePaths, [
    'phases/13-tools-and-protocols/22-skills-and-agent-sdks',
  ]);
  assert.equal(learningPath.optionalLessons[0].required, false);
});

test('learning path manifests reject duplicate and unresolved prerequisite checks', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-learning-paths-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'learning-paths'), { recursive: true });
  const lessonPath = 'phases/13-tools-and-protocols/22-skills-and-agent-sdks';
  const phases = [{
    id: 13,
    name: 'Tools and Protocols',
    lessons: [{
      name: 'Skills and Agent SDKs',
      type: 'Build',
      lang: 'Python',
      url: 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/' + lessonPath + '/',
    }],
  }];
  const manifestFile = path.join(root, 'learning-paths', 'agent-skills.json');

  fs.writeFileSync(manifestFile, JSON.stringify({
    id: 'agent-skills',
    prerequisites: [{ id: 'poisoning' }, { id: 'poisoning' }],
    lessons: [{ path: lessonPath, prerequisiteChecks: ['poisoning'] }],
  }));
  assert.throws(
    () => parseLearningPaths(root, phases),
    /repeats prerequisite id: poisoning/
  );

  fs.writeFileSync(manifestFile, JSON.stringify({
    id: 'agent-skills',
    prerequisites: [{ id: 'poisoning' }],
    lessons: [{ path: lessonPath, prerequisiteChecks: ['poisoning-typo'] }],
  }));
  assert.throws(
    () => parseLearningPaths(root, phases),
    /references an unknown prerequisite check: poisoning-typo/
  );
});

test('learning path manifests reject invalid prerequisite path graphs', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-learning-paths-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'learning-paths'), { recursive: true });
  const paths = [
    'phases/13-tools-and-protocols/22-skills-and-agent-sdks',
    'phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure',
    'phases/13-tools-and-protocols/25-skill-invocation-and-routing',
  ];
  const github = 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/';
  const phases = [{
    id: 13,
    name: 'Tools and Protocols',
    lessons: paths.map((lessonPath, index) => ({
      name: `Lesson ${index + 1}`,
      type: 'Build',
      lang: 'Python',
      url: github + lessonPath + '/',
    })),
  }];
  const manifestFile = path.join(root, 'learning-paths', 'route.json');
  const writeRoute = lessons => fs.writeFileSync(
    manifestFile,
    JSON.stringify({ id: 'route', lessons })
  );

  writeRoute([
    { path: paths[0] },
    { path: paths[1], prerequisitePaths: ['phases/13-tools-and-protocols/99-missing'] },
  ]);
  assert.throws(
    () => parseLearningPaths(root, phases),
    /references an unknown prerequisite path/
  );

  writeRoute([
    { path: paths[0] },
    { path: paths[1], prerequisitePaths: [paths[1]] },
  ]);
  assert.throws(
    () => parseLearningPaths(root, phases),
    /cannot depend on itself/
  );

  writeRoute([
    { path: paths[0], prerequisitePaths: [paths[1]] },
    { path: paths[1] },
  ]);
  assert.throws(
    () => parseLearningPaths(root, phases),
    /has a forward prerequisite/
  );

  writeRoute([
    { path: paths[0], prerequisitePaths: [paths[1]] },
    { path: paths[1], prerequisitePaths: [paths[0]] },
  ]);
  assert.throws(
    () => parseLearningPaths(root, phases),
    /contains a prerequisite cycle/
  );
});

test('repository Agent Skills path routes 22 to 24 and keeps 23 optional', () => {
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const phases = parseReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), roadmap);
  const learningPath = parseLearningPaths(root, phases).find(entry => entry.id === 'agent-skills');

  assert.ok(learningPath);
  assert.deepEqual(learningPath.lessons.map(entry => entry.lesson), [22, 24, 25, 26, 27]);
  assert.deepEqual(learningPath.optionalLessons.map(entry => entry.lesson), [23]);
  assert.equal(learningPath.lessons[0].path, 'phases/13-tools-and-protocols/22-skills-and-agent-sdks');
  assert.equal(learningPath.lessons[1].path, 'phases/13-tools-and-protocols/24-skill-discovery-and-progressive-disclosure');
  assert.deepEqual(learningPath.lessons[3].prerequisitePaths, [
    'phases/13-tools-and-protocols/25-skill-invocation-and-routing',
  ]);
  assert.deepEqual(learningPath.lessons[3].prerequisiteChecks, [
    'tool-poisoning-and-untrusted-instructions',
  ]);
  const poisoningPreflight = learningPath.prerequisites.find(
    entry => entry.id === 'tool-poisoning-and-untrusted-instructions'
  );
  assert.equal(poisoningPreflight.title, 'Tool poisoning and untrusted instructions');
  assert.equal(poisoningPreflight.required, true);
  assert.equal(Object.hasOwn(poisoningPreflight, 'path'), false);
});

test('optional MCP capstone keeps its prerequisite gate in every lesson reader surface', () => {
  const root = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'learning-paths', 'model-context-protocol.json'), 'utf8'));
  const capstone = manifest.optionalLessons.find(entry => entry.lesson === 23);
  const completedPaths = new Set();
  const progress = loadLearningPathProgressRuntime(createMemoryStorage());
  const isLessonComplete = lessonPath => completedPaths.has(lessonPath);

  assert.ok(capstone);
  assert.equal(capstone.required, false);
  assert.deepEqual(capstone.prerequisitePaths, [
    'phases/13-tools-and-protocols/19-a2a-protocol',
    'phases/13-tools-and-protocols/20-opentelemetry-genai',
  ]);
  assert.equal(progress.canEnter(manifest, capstone, isLessonComplete), false);
  assert.deepEqual(Array.from(progress.unmetPaths(capstone, isLessonComplete)), capstone.prerequisitePaths);
  completedPaths.add(capstone.prerequisitePaths[0]);
  assert.equal(progress.canEnter(manifest, capstone, isLessonComplete), false);
  completedPaths.add(capstone.prerequisitePaths[1]);
  assert.equal(progress.canEnter(manifest, capstone, isLessonComplete), true);

  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  assert.match(lessonHtml, /var focusedEntry = flatLessons\.find\(function \(item\) \{ return item\.path === lessonPath; \}\) \|\| null/);
  assert.match(lessonHtml, /learningPathPrerequisiteCallout\(focusedEntry, 'Required before this lesson'\)/);
  assert.match(lessonHtml, /var focusedOptionalLocked = learningPathEntryLocked\(focusedOptionalLesson\)/);
  assert.match(
    lessonHtml,
    /class="path-completion-link' \+ learningPathGateClass\(focusedOptionalLesson\)[\s\S]{0,300}learningPathGateAttributes\(focusedOptionalLesson\)/
  );
  assert.match(lessonHtml, /focusedOptionalLocked \? 'Locked optional capstone: ' : 'Optional capstone: '/);
});

test('Agent Skills knowledge preflight persists per path and gates Lesson 26 deterministically', () => {
  const root = path.resolve(__dirname, '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'learning-paths', 'agent-skills.json'), 'utf8'));
  const lesson = manifest.lessons.find(entry => entry.lesson === 26);
  const checkId = 'tool-poisoning-and-untrusted-instructions';
  const storage = createMemoryStorage();
  const progress = loadLearningPathProgressRuntime(storage);

  assert.equal(progress.storageKey, 'aifs:learning-path-progress:v1');
  const completedPaths = new Set();
  const isLessonComplete = lessonPath => completedPaths.has(lessonPath);
  assert.equal(progress.canEnter(manifest, lesson, isLessonComplete), false);
  assert.deepEqual(Array.from(progress.unmetPaths(lesson, isLessonComplete)), [
    'phases/13-tools-and-protocols/25-skill-invocation-and-routing',
  ]);
  assert.deepEqual(
    Array.from(progress.unmetChecks(manifest, lesson), check => check.id),
    [checkId]
  );

  assert.equal(progress.confirm(manifest.id, checkId), true);
  assert.equal(progress.canEnter(manifest, lesson, isLessonComplete), false);
  completedPaths.add('phases/13-tools-and-protocols/25-skill-invocation-and-routing');
  assert.equal(progress.canEnter(manifest, lesson, isLessonComplete), true);
  assert.equal(
    storage.value(progress.storageKey),
    JSON.stringify({ version: 1, paths: { 'agent-skills': { checks: { [checkId]: true } } } })
  );

  const restored = loadLearningPathProgressRuntime(storage);
  assert.equal(restored.isConfirmed('agent-skills', checkId), true);
  assert.equal(restored.isConfirmed('model-context-protocol', checkId), false);
  assert.equal(restored.canEnter(manifest, lesson, isLessonComplete), true);
});

test('learning path navigation selects the first actually unmet knowledge check', () => {
  const manifest = {
    id: 'agent-skills',
    prerequisites: [
      { id: 'first', title: 'First check' },
      { id: 'second', title: 'Second check' },
    ],
  };
  const lesson = { prerequisiteChecks: ['first', 'second'] };
  const progress = loadLearningPathProgressRuntime(createMemoryStorage());

  assert.equal(progress.firstUnmetCheckId(manifest, lesson), 'first');
  assert.equal(progress.confirm(manifest.id, 'first'), true);
  assert.equal(progress.firstUnmetCheckId(manifest, lesson), 'second');
});

test('generic course skills dispatch every supported state to an installed owner', () => {
  const root = path.resolve(__dirname, '..');
  const routeOwners = [
    ['LEARNING.md', 'learn'],
    ['MCP-LEARNING.md', 'learn-mcp'],
    ['AGENT-SKILLS-LEARNING.md', 'learn-agent-skills'],
    ['CLAUDE-CERTIFICATION.md', 'claude-certification'],
  ];

  for (const name of ['learn', 'start-learning']) {
    const source = fs.readFileSync(path.join(root, 'skills', name, 'SKILL.md'), 'utf8');
    const mirror = fs.readFileSync(path.join(root, '.claude', 'skills', name, 'SKILL.md'), 'utf8');
    const section = source.match(/## Focused Agent Skills handoff\s+([\s\S]*?)(?=\n## |$)/);
    assert.ok(section, `${name} is missing the focused Agent Skills handoff`);
    assert.match(section[1], /AGENT-SKILLS-LEARNING\.md/);
    assert.match(section[1], /learn-agent-skills/);
    assert.match(section[1], /do not\s+(?:copy Agent Skills state into|create)\s+`LEARNING\.md`/);
    const resume = source.match(/## Resume routing across course modes\s+([\s\S]*?)(?=\n## |$)/);
    assert.ok(resume, `${name} is missing cross-route resume handling`);
    for (const [stateFile, owner] of routeOwners) {
      assert.match(
        resume[1],
        new RegExp('`' + stateFile.replace('.', '\\.') + '` belongs to `' + owner + '`'),
        `${name} does not dispatch ${stateFile} to ${owner}`
      );
      assert.ok(fs.existsSync(path.join(root, 'skills', owner, 'SKILL.md')), `${owner} is not installed`);
      assert.ok(fs.existsSync(path.join(root, '.claude', 'skills', owner, 'SKILL.md')), `${owner} mirror is not installed`);
    }
    assert.match(
      resume[1],
      /`MCP-ENGINEERING-LEARNING\.md` is the legacy filename[\s\S]*?`learn-mcp` route, not a separate route/
    );
    assert.match(resume[1], /names a route[\s\S]*?(?:use|dispatch to)\s+its\s+owner[\s\S]*?even when other state files exist/);
    assert.match(resume[1], /(?:group the files by route owner|collect the owners whose state files\s+exist)/);
    assert.match(resume[1], /If exactly one route(?:\s+owner)?\s+(?:is\s+represented|remains)[\s\S]*?(?:resume|invoke)\s+(?:its\s+owner|it|that\s+owner)/);
    assert.match(resume[1], /If two\s+or more\s+(?:distinct\s+routes\s+are\s+represented|route\s+owners\s+remain)/);
    assert.match(resume[1], /ask which\s+(?:one|route)\s+to\s+resume/);
    assert.match(source, /Legacy runtimes[\s\S]*?`learn-mcp-engineering` as an alias[\s\S]*?`learn-mcp`/);
    assert.match(source, /learning-paths\/model-context-protocol\.json/);
    assert.doesNotMatch(source, /learning-paths\/mcp-engineering\.json/);
    assert.equal(source, mirror, `${name} skill mirrors diverged`);

    const genericStart = name === 'learn'
      ? source.indexOf('## Step 0')
      : source.indexOf('If `LEARNING.md` already exists');
    assert.ok(source.indexOf('## Resume routing across course modes') < genericStart);
  }

  assert.ok(fs.existsSync(path.join(root, 'learning-paths', 'model-context-protocol.json')));
  assert.ok(fs.existsSync(path.join(root, 'learning-paths', 'agent-skills.json')));
  assert.equal(fs.existsSync(path.join(root, 'learning-paths', 'mcp-engineering.json')), false);
  assert.equal(fs.existsSync(path.join(root, 'skills', 'learn-mcp-engineering')), false);
});

test('terminal quiz skills isolate answer keys and use neutral reply formats', () => {
  const root = path.resolve(__dirname, '..');
  const neutralSkills = [
    'check-understanding',
    'find-your-level',
    'learn',
    'learn-agent-skills',
    'learn-mcp',
    'start-learning',
  ];
  const sources = neutralSkills.map(name => {
    const canonical = fs.readFileSync(path.join(root, 'skills', name, 'SKILL.md'), 'utf8');
    const mirror = fs.readFileSync(path.join(root, '.claude', 'skills', name, 'SKILL.md'), 'utf8');
    assert.equal(canonical, mirror, `${name} skill mirrors diverged`);
    return canonical;
  });
  const placement = sources[neutralSkills.indexOf('find-your-level')];
  const canonicalKey = fs.readFileSync(
    path.join(root, 'skills', 'find-your-level', 'references', 'answer-key.md'),
    'utf8'
  );
  const mirrorKey = fs.readFileSync(
    path.join(root, '.claude', 'skills', 'find-your-level', 'references', 'answer-key.md'),
    'utf8'
  );

  assert.match(placement, /references\/answer-key\.md/);
  assert.match(placement, /Reply with Q1: <letter>, Q2: <letter>\./);
  assert.doesNotMatch(placement, /\*\*Correct:/);
  assert.equal(canonicalKey, mirrorKey);
  const answers = new Map(
    Array.from(canonicalKey.matchAll(/^- Q(\d+): ([A-D])\./gm), match => [Number(match[1]), match[2]])
  );
  const questionBlocks = Array.from(
    placement.matchAll(/\*\*Q(\d+)\.\*\*[\s\S]*?(?=\n---|\n\*\*Q\d+\.\*\*|\n## )/g)
  );
  assert.equal(questionBlocks.length, 10);
  for (const match of questionBlocks) {
    const questionNumber = Number(match[1]);
    const options = Array.from(match[0].matchAll(/^- ([A-D])\) (.+)$/gm), option => ({
      letter: option[1],
      text: option[2].trim(),
    }));
    const correct = options.find(option => option.letter === answers.get(questionNumber));
    assert.ok(correct, `Q${questionNumber} is missing its keyed answer`);
    assert.ok(
      options.some(option => option.letter !== correct.letter && option.text.length >= correct.text.length),
      `Q${questionNumber} exposes its answer as the uniquely longest option`
    );
  }
  for (let round = 1; round <= 5; round++) {
    assert.match(canonicalKey, new RegExp(`## Round ${round}:`));
  }
  const combined = sources.join('\n');
  assert.match(combined, /Reply with one letter: <A\|B\|C\|D>\./);
  assert.doesNotMatch(combined, /Reply like Q\d+:\s*[A-D]\b/i);
  assert.doesNotMatch(combined, /Reply with[^.\n]{0,80}\b[A-D]\s*,\s*[A-D]\b/i);
});

test('the vectors and matrices quiz has parallel choices and varied answer positions', () => {
  const root = path.resolve(__dirname, '..');
  const file = path.join(
    root,
    'phases',
    '01-math-foundations',
    '02-vectors-matrices-operations',
    'quiz.json'
  );
  const questions = JSON.parse(fs.readFileSync(file, 'utf8')).questions;
  const expectedAnswers = [
    "The first matrix's columns must equal the second matrix's rows",
    'A square matrix with ones on the diagonal and zeros elsewhere',
    'Element-wise multiplication uses matching entries; matrix multiplication uses row-column dot products',
    'It expands b across compatible batch dimensions before addition',
    'The matrix is singular and cannot have an inverse',
    'It exchanges the matrix rows and columns',
  ];

  assert.equal(questions.length, expectedAnswers.length);
  assert.deepEqual(
    questions.map(question => question.options[question.correct]),
    expectedAnswers
  );
  assert.ok(new Set(questions.map(question => question.correct)).size >= 4);
  assert.match(questions[3].explanation, /b\[:, None\]/);
  assert.match(questions[3].explanation, /trailing-dimension alignment/);
  assert.match(questions[3].explanation, /does not reliably broadcast across the batch axis/);
  for (const question of questions) {
    const wordCounts = question.options.map(option => option.trim().split(/\s+/).length);
    const correctWords = wordCounts[question.correct];
    const distractorWords = wordCounts.filter((_, index) => index !== question.correct).sort((a, b) => a - b);
    const medianDistractor = distractorWords[1];
    assert.ok(
      correctWords <= medianDistractor * 1.6,
      `correct option is an obvious length outlier: ${question.question}`
    );
  }
});

test('new Phase 14 quizzes use one pre, three check, and two post questions', () => {
  const root = path.resolve(__dirname, '..');
  const quizPaths = [
    '44-plan-from-evidence',
    '47-outcomes-before-output',
    '48-discover-the-real-workflow',
    '51-write-specifications-that-preserve-judgment',
    '54-build-the-feedback-ratchet',
  ];

  for (const lesson of quizPaths) {
    const quiz = JSON.parse(fs.readFileSync(
      path.join(root, 'phases', '14-agent-engineering', lesson, 'quiz.json'),
      'utf8'
    ));
    const stages = quiz.questions.map(question => question.stage);
    assert.equal(stages.filter(stage => stage === 'pre').length, 1, lesson);
    assert.equal(stages.filter(stage => stage === 'check').length, 3, lesson);
    assert.equal(stages.filter(stage => stage === 'post').length, 2, lesson);
  }
});

test('course guide shape count matches its six routing bullets in both mirrors', () => {
  const root = path.resolve(__dirname, '..');
  for (const file of [
    path.join(root, 'skills', 'course-guide', 'SKILL.md'),
    path.join(root, '.claude', 'skills', 'course-guide', 'SKILL.md'),
  ]) {
    const source = fs.readFileSync(file, 'utf8');
    const routing = source.match(/1\. \*\*Interpret the ask\*\*[\s\S]*?(?=\n2\. \*\*Scan the Contents tables\*\*)/);
    assert.ok(routing, `${file} is missing the routing-shape section`);
    assert.match(routing[0], /one of six shapes/);
    assert.equal(Array.from(routing[0].matchAll(/^\s+- \*[^*]+\*/gm)).length, 6);
  }
});

test('public curriculum counts match the canonical lesson and artifact inventory', () => {
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const phases = parseReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), roadmap);
  const artifacts = discoverArtifacts();
  const lessons = phases.reduce((total, phase) => total + phase.lessons.length, 0);
  const lessonDirectories = fs.readdirSync(path.join(root, 'phases'), { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^\d+-/.test(entry.name))
    .reduce((total, phase) => total + fs.readdirSync(path.join(root, 'phases', phase.name), { withFileTypes: true })
      .filter(entry => entry.isDirectory() && /^\d+-/.test(entry.name)).length, 0);
  const skills = artifacts.filter(artifact => artifact.kind === 'skill').length;
  const prompts = artifacts.filter(artifact => artifact.kind === 'prompt').length;
  const phaseCount = phases.length;

  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
  const banner = fs.readFileSync(path.join(root, 'assets', 'banner.svg'), 'utf8');
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const lessonPage = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');

  assert.equal(lessonDirectories, lessons, 'README lesson inventory must match numbered lesson directories');
  assert.match(readme, new RegExp(`> ${lessons} lessons\\. ${phaseCount} phases\\.`));
  assert.match(readme, new RegExp(`The repo ships ${skills} skills and ${prompts} prompts`));
  assert.match(agents, new RegExp(`${lessons} lessons\\. ${phaseCount} phases\\.`));
  assert.match(
    banner,
    new RegExp(`${phaseCount} PHASES\\s+·\\s+${lessons} LESSONS\\s+·\\s+${skills} SKILLS\\s+·\\s+${prompts} PROMPTS`)
  );
  assert.match(homepage, new RegExp(`${lessons} lessons\\. ${phaseCount} phases\\.`));
  assert.match(lessonPage, new RegExp(`${lessons} lessons across ${phaseCount} phases`));
  const socialSources = fs.readdirSync(__dirname).filter(filename => filename.endsWith('.html')).map(filename => path.join(__dirname, filename))
    .concat(['lesson.js', 'certification.js'].map(filename => path.join(root, 'api', filename)), path.join(__dirname, 'build-manuals.js'), path.join(__dirname, 'build-hubs.js'));
  for (const filename of socialSources) {
    assert.doesNotMatch(fs.readFileSync(filename, 'utf8'), /og-image\.png/, `${path.basename(filename)} must point at its generated social card`);
  }
});

test('repository exposes the canonical Model Context Protocol learning path only', () => {
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const phases = parseReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), roadmap);
  const learningPaths = parseLearningPaths(root, phases);
  const modelContextProtocol = learningPaths.find(entry => entry.id === 'model-context-protocol');

  assert.ok(modelContextProtocol);
  assert.equal(modelContextProtocol.title, 'Model Context Protocol (MCP)');
  assert.equal(modelContextProtocol.lessons[0].path, 'phases/13-tools-and-protocols/06-mcp-fundamentals');
  assert.equal(learningPaths.some(entry => entry.id === 'mcp-engineering'), false);
  assert.equal(fs.existsSync(path.join(root, 'learning-paths', 'mcp-engineering.json')), false);
});

test('repository exposes the four core AI engineering learning paths', () => {
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const phases = parseReadme(readme, roadmap);
  const learningPaths = parseLearningPaths(root, phases);
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const domains = [
    ['building-and-deploying-ai-applications', 'Building and Deploying AI Applications', 12],
    ['software-engineering-fundamentals', 'Software Engineering Fundamentals', 13],
    ['using-coding-agents', 'Agent-Assisted Engineering', 16],
    ['shaping-the-build', 'Product Judgment and Delivery', 8],
  ];

  for (const [id, title, lessonCount] of domains) {
    const learningPath = learningPaths.find(entry => entry.id === id);
    assert.ok(learningPath, `${id} manifest is missing`);
    assert.equal(learningPath.title, title);
    assert.equal(learningPath.lessons.length, lessonCount);
    assert.match(homepage, new RegExp(`>${title}<`, 'i'));
  }

  const shaping = learningPaths.find(entry => entry.id === 'shaping-the-build');
  assert.deepEqual(
    shaping.lessons.map(entry => entry.path),
    [
      'phases/14-agent-engineering/47-outcomes-before-output',
      'phases/14-agent-engineering/48-discover-the-real-workflow',
      'phases/14-agent-engineering/49-map-assumptions-and-risk',
      'phases/14-agent-engineering/50-choose-the-smallest-testable-slice',
      'phases/14-agent-engineering/51-write-specifications-that-preserve-judgment',
      'phases/14-agent-engineering/52-design-success-metrics',
      'phases/14-agent-engineering/53-prototype-pilot-or-production',
      'phases/14-agent-engineering/54-build-the-feedback-ratchet',
    ]
  );
  assert.match(homepage, /assets\/figures\/006-ai-engineering-learning-paths\.svg/);
  assert.match(homepage, /assets\/figures\/006-ai-engineering-learning-paths-mobile\.svg/);
  assert.equal((homepage.match(/class="learning-paths-node /g) || []).length, domains.length);
  const homepageTargets = new Map([
    ['building-and-deploying-ai-applications', ['Building and Deploying AI Applications', 'building-and-deploying']],
    ['software-engineering-fundamentals', ['Software Engineering Fundamentals', 'software-fundamentals']],
    ['using-coding-agents', ['Agent-Assisted Engineering', 'coding-agents']],
    ['shaping-the-build', ['Product Judgment and Delivery', 'shaping-the-build']],
  ]);
  for (const [id] of domains) {
    const [title, anchor] = homepageTargets.get(id);
    assert.match(
      homepage,
      new RegExp(`class="learning-paths-node [^"]+"[^>]+href="learning-paths\\.html#${anchor}"[^>]+aria-label="Explore the competencies for ${title}"`)
    );
  }
  assert.match(readme, /<!-- STATS:START[\s\S]*?<p align="center"><sub><b>[^<]+<\/b> readers[\s\S]*?<!-- STATS:END -->/);
  assert.doesNotMatch(readme, /\[stats-start\]: #/);
  assert.doesNotMatch(readme, /## AI Engineering Learning Paths|site\/assets\/figures\/006-ai-engineering-learning-paths\.svg/);
});

test('homepage preserves live GitHub CTAs and the motion-aware learner marquee', () => {
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const headerSource = fs.readFileSync(path.join(__dirname, 'header.js'), 'utf8');
  const mastheadCta = homepage.match(/<div class="masthead-cta">([\s\S]*?)<\/div>/);
  const learnerStrip = homepage.match(/<section class="learners-strip"[\s\S]*?<\/section>/);
  const learnerStyles = homepage.match(/\/\* Learner organization index \*\/([\s\S]*?)\.masthead-install-caption/);

  assert.match(homepage, /<nav class="header-nav" hidden>/, 'menu must start closed before the header script loads');
  const masthead = homepage.match(/<section class="manual-masthead [\s\S]*?<\/section>/)[0];
  assert.ok(mastheadCta && masthead.includes(mastheadCta[0]), 'prominent masthead CTA row is missing');
  assert.match(masthead, /id="installCopy"[\s\S]*?data-cmd="npx skills add rohitg00\/ai-engineering-from-scratch"[\s\S]*?id="installCmd">/);
  assert.match(masthead, /id="homeNextStep">[\s\S]*?New here\? Pick where to start/);
  assert.match(masthead, /id="mastheadLessonCount">\d+ lessons[\s\S]*?id="mastheadPhaseCount">\d+ phases/);
  assert.match(mastheadCta[0], /<span id="mastheadStartLabel">Start the Course<\/span>/);
  assert.match(mastheadCta[0], /href="learning-paths\.html"[\s\S]*?<span>Explore Learning Paths<\/span>/);
  assert.doesNotMatch(mastheadCta[0], /Start (?:MCP Engineering|Agent Skills)/i);
  assert.match(
    mastheadCta[0],
    /<a class="masthead-btn masthead-btn--quiet" href="https:\/\/github\.com\/rohitg00\/ai-engineering-from-scratch"[^>]*aria-label="Star ai-engineering-from-scratch on GitHub"[^>]*>[\s\S]*?<span>Star on GitHub<\/span>[\s\S]*?<span class="masthead-btn-count" data-gh-stars="rohitg00\/ai-engineering-from-scratch" data-loading="true">/
  );
  assert.match(
    mastheadCta[0],
    /<a class="masthead-btn masthead-btn--quiet" href="https:\/\/github\.com\/rohitg00"[^>]*aria-label="Follow Rohit Ghumare on GitHub"[^>]*>[\s\S]*?<span>Follow @rohitg00<\/span>/
  );
  assert.match(homepage, /<script src="header\.js\?v=[^"]+" defer><\/script>/);
  assert.match(headerSource, /\[data-gh-stars="' \+ REPO \+ '"\]/);
  assert.match(headerSource, /fetch\('https:\/\/api\.github\.com\/repos\/' \+ REPO/);
  assert.match(headerSource, /var n = data\.stargazers_count;[\s\S]*?paint\(n\)/);

  assert.match(homepage, /<section class="manual-masthead[^"]*"[^>]*>[\s\S]*?<figure class="descent" data-descent/);
  assert.match(homepage, /<script src="descent\.js\?v=[^"]+" defer><\/script>/);
  assert.match(homepage, /id="descentTitle" href="lesson\?path=phases\/01-math-foundations\/08-optimization"/);

  assert.ok(learnerStrip, 'institution and company learner strip is missing');
  assert.match(learnerStrip[0], /data-marquee/);
  assert.match(learnerStrip[0], /class="marquee-track"/);
  assert.match(learnerStrip[0], /class="marquee-half"/);
  assert.ok((learnerStrip[0].match(/class="marquee-item/g) || []).length >= 12);
  ['Apple', 'Google', 'OpenAI', 'UC Berkeley', 'Stanford', 'MIT'].forEach(name => {
    assert.ok(learnerStrip[0].includes(name), `learner marquee is missing ${name}`);
  });

  assert.ok(learnerStyles, 'learner marquee styles are missing');
  assert.match(learnerStyles[0], /\.marquee-track\s*\{[\s\S]*?width: max-content/);
  assert.match(learnerStyles[0], /\.marquee\.is-ready \.marquee-track\s*\{[\s\S]*?animation: marquee-left var\(--marquee-dur, 36s\) linear infinite/);
  assert.match(learnerStyles[0], /@keyframes marquee-left\s*\{\s*to\s*\{\s*transform: translateX\(-50%\)/);
  assert.match(homepage, /querySelectorAll\('\[data-marquee\]'\)/);
  assert.match(homepage, /clone = half\.cloneNode\(true\);[\s\S]*?clone\.setAttribute\('aria-hidden', 'true'\);[\s\S]*?track\.appendChild\(clone\)/);
  assert.match(homepage, /marquee\.classList\.add\('is-ready'\)/);

  assert.match(learnerStyles[0], /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.marquee\s*\{[\s\S]*?overflow-x: auto/);
  assert.match(learnerStyles[0], /\.marquee\.is-ready \.marquee-track\s*\{[\s\S]*?animation: none;[\s\S]*?transform: none/);
  assert.match(learnerStyles[0], /\.marquee-track > \[aria-hidden="true"\]\s*\{\s*display: none/);
  assert.match(homepage, /if \(reducedMotion\.matches \|\| !half\.offsetWidth\) return/);
  assert.match(homepage, /reducedMotion\.addEventListener\('change', buildAll\)/);
});

test('curriculum filters cover each published phase exactly once and start unfiltered', () => {
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const phases = parseReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), roadmap);
  const filters = [...homepage.matchAll(/<button [^>]*data-phases="([^"]+)" aria-pressed="([^"]+)"/g)];
  assert.deepEqual(filters[0].slice(1), ['all', 'true']);
  assert.ok(filters.slice(1).every(([, , pressed]) => pressed === 'false'));
  assert.deepEqual(filters.slice(1).flatMap(([, ids]) => ids.split(' ').map(Number)), phases.map(p => p.id));
  const app = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.match(app, /<button type="button" class="phase-card" [^>]*aria-haspopup="dialog"/);
  assert.doesNotMatch(app, /isLessonComplete\(/, 'render from the progress snapshot instead of re-reading storage for each lesson');
});

test('each learning rate follows the displayed loss surface and stays on the plot', () => {
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const { loss, minimum, descent, project, steps } = require('./descent');
  const rates = [...homepage.matchAll(/<option value="([\d.]+)" data-hint/g)].map(match => Number(match[1]));
  assert.deepEqual(rates, [0.08, 0.3, 1.5]);
  assert.equal(loss(minimum.x, minimum.y), 0);
  for (const rate of rates) {
    const path = descent(rate);
    assert.equal(path.length, steps + 1);
    for (const [i, point] of path.entries()) {
      const { x, y } = point;
      assert.equal(point.loss, loss(x, y));
      assert.ok(Math.abs(x) <= 2.4 && Math.abs(y) <= 1.95);
      const [u, v] = project(point);
      assert.ok(u > 0 && u < 620 && v > 0 && v < 355);
      if (i === steps) continue;
      const delta = 1e-6;
      assert.ok(Math.abs(path[i + 1].x - x + rate * (loss(x + delta, y) - point.loss) / delta) < 1e-5);
      assert.ok(Math.abs(path[i + 1].y - y + rate * (loss(x, y + delta) - point.loss) / delta) < 1e-5);
    }
  }
  const [slow, normal, fast] = rates.map(descent);
  assert.ok(normal.every((p, i) => !i || p.loss < normal[i - 1].loss));
  assert.ok(normal[steps].loss < 0.02 && slow[steps].loss > 1);
  assert.ok(fast[4].loss > fast[3].loss, 'the example calls out overshooting at step 4');
});

test('reader prose stays ragged-right without browser-inserted hyphens', () => {
  const styles = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
  const homepage = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');

  assert.match(styles, /body\s*\{[\s\S]*?hyphens: none;[\s\S]*?-webkit-hyphens: none;/);
  assert.match(lessonHtml, /\.lesson-article p\s*\{[\s\S]*?text-align: left;[\s\S]*?hyphens: none;[\s\S]*?-webkit-hyphens: none;/);
  assert.match(homepage, /\.preface-body\s*\{[\s\S]*?text-align: left;[\s\S]*?hyphens: none;[\s\S]*?-webkit-hyphens: none;/);

  [styles, homepage, lessonHtml].forEach(source => {
    assert.doesNotMatch(source, /(?:-webkit-)?hyphens:\s*auto/);
    assert.doesNotMatch(source, /text-align:\s*justify/);
  });
});

test('shared header keeps its menu at desktop widths without hiding GitHub stars or search', () => {
  const headerSource = fs.readFileSync(path.join(__dirname, 'header.js'), 'utf8');
  const styles = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
  const movableTools = headerSource.match(/function isMovableTool\(child\) \{([\s\S]*?)\n    \}/);

  assert.doesNotMatch(headerSource, /restoreDesktopTools/);
  assert.match(headerSource, /var COMPACT_HEADER_QUERY = '\(max-width: 1180px\)'/);
  assert.match(headerSource, /var PRIORITY_LABELS = \['catalog', 'learning paths', 'projects', 'practice', 'interviews'\]/);
  assert.match(headerSource, /function setupTabBar\(\) \{[\s\S]*?document\.querySelector\('\.lesson-layout'\)\) return;/);
  assert.match(headerSource, /nav\.hidden = !open;/);
  assert.match(headerSource, /var NARROW_HEADER_QUERY = '\(max-width: 820px\)'/);
  assert.match(headerSource, /priorityNav\.className = 'header-priority-nav'/);
  assert.match(headerSource, /PRIORITY_LABELS\.indexOf\(label\) < 0/);
  assert.match(headerSource, /ensureNavigationLink\(nav, 'learning-paths\.html', 'Learning Paths', ''\)/);
  assert.match(headerSource, /if \(isNarrow\) restorePriorityLinks\(\);[\s\S]*?else movePriorityLinksOut\(\)/);

  assert.match(
    headerSource,
    /github\.setAttribute\('data-header-persistent', 'true'\);[\s\S]*?inner\.insertBefore\(github, nav\.nextSibling\)/
  );
  assert.match(headerSource, /classList\.contains\('search-toggle'\)/);
  assert.ok(movableTools, 'compact header tool filter is missing');
  ['priorityNav', 'github', 'search'].forEach(control => {
    assert.match(movableTools[0], new RegExp(`child !== ${control}`));
  });
  assert.match(headerSource, /function appendTool\(child\) \{[\s\S]*?tts-toggle[\s\S]*?tools\.appendChild\(child\)/);
  assert.match(headerSource, /new MutationObserver\([\s\S]*?isMovableTool\(added\[j\]\)[\s\S]*?appendTool\(added\[j\]\)/);

  assert.match(headerSource, /toggle\.setAttribute\('aria-controls', nav\.id\)/);
  assert.match(headerSource, /toggle\.setAttribute\('aria-expanded', open \? 'true' : 'false'\)/);
  assert.match(headerSource, /event\.key !== 'ArrowDown'[\s\S]*?setOpen\(true, false\)[\s\S]*?firstLink\.focus\(\)/);
  assert.match(headerSource, /open && !header\.contains\(event\.target\)[\s\S]*?setOpen\(false, false\)/);
  assert.match(headerSource, /event\.key === 'Escape'[\s\S]*?setOpen\(false, true\)/);

  assert.match(styles, /\.header-inner\s*\{[\s\S]*?width: 100%;[\s\S]*?max-width: 1360px;[\s\S]*?min-width: 0;/);
  assert.match(styles, /\.header-nav,\s*\n\.header-priority-nav\s*\{[\s\S]*?white-space: nowrap;/);
  assert.doesNotMatch(styles, /@media \(max-width: (?:1400|1480)px\)/);
  assert.match(styles, /\.header-menu-toggle\s*\{\s*order: 5;\s*display: inline-flex;[\s\S]*?\.header-priority-nav\s*\{[\s\S]*?\.header-inner > \.header-github[\s\S]*?\.header-inner > \.search-toggle[\s\S]*?\.header-nav\s*\{[\s\S]*?width: min\(360px, calc\(100vw - 32px\)\);[\s\S]*?overflow-y: auto;/);
  assert.match(styles, /@media \(max-width: 820px\) \{[\s\S]*?\.header-priority-nav\s*\{\s*display: none;[\s\S]*?\.header-inner > \.header-github[\s\S]*?\.header-inner > \.search-toggle/);
  assert.match(styles, /@media \(max-width: 480px\) \{[\s\S]*?\.header-inner > \.header-github svg\s*\{\s*display: none;[\s\S]*?\.header-inner > \.header-github::before/);
});

test('website motion contracts keep interaction state stable and compositor-friendly', () => {
  const appSource = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const agentSource = fs.readFileSync(path.join(__dirname, 'figures-agents-alignment.js'), 'utf8');
  const ttsSource = fs.readFileSync(path.join(__dirname, 'tts.js'), 'utf8');
  const roadmapSource = fs.readFileSync(path.join(__dirname, 'roadmap.js'), 'utf8');

  const styles = fs.readFileSync(path.join(__dirname, 'course-home.css'), 'utf8');
  const animation = fs.readFileSync(path.join(__dirname, 'descent.js'), 'utf8');
  assert.match(styles, /\.phase-card-bar span\s*\{[^}]*transform-origin: left center/);
  assert.match(appSource, /phase-card-bar[^;]*transform:scaleX\(/);
  assert.match(animation, /marker\.style\.transform = 'translate\('/);
  assert.match(animation, /prefers-reduced-motion: reduce/);
  assert.match(animation, /if \(document\.hidden\) pause\(\)/);
  assert.match(animation, /if \(!entries\[0\]\.isIntersecting\) pause\(\)/);
  assert.match(appSource, /barFill\.style\.transform = 'scaleX\('/);
  assert.doesNotMatch(appSource, /barFill\.style\.width\s*=/);

  const agentLoop = agentSource.match(/function agentLoop\(host\) \{[\s\S]*?\n  \}\n\n  \/\/ .* react-trace/);
  assert.ok(agentLoop, 'persistent Agent Loop renderer is missing');
  const agentSteps = agentLoop[0].match(/var steps = \[([\s\S]*?)\n    \];/);
  assert.ok(agentSteps, 'Agent Loop step sequence is missing');
  assert.equal((agentSteps[1].match(/\{ node:/g) || []).length, 12);
  assert.match(agentLoop[0], /transition:stroke 180ms[^'\"]*,opacity 180ms/);
  assert.doesNotMatch(agentLoop[0], /transition:[^'\"]*stroke-width/);
  assert.doesNotMatch(agentLoop[0], /edgeEls\[i\]\.setAttribute\('stroke-width'/);
  assert.match(agentLoop[0], /STEP ' \+ \(state\.step \+ 1\) \+ ' OF 12/);

  const place = ttsSource.match(/function place\(x, y, persist, limits\) \{[\s\S]*?\n  \}/);
  const placeDuringDrag = ttsSource.match(/function placeDuringDrag\(x, y, limits\) \{[\s\S]*?\n  \}/);
  assert.ok(place && placeDuringDrag, 'TTS placement functions are missing');
  assert.match(place[0], /style\.transform = 'translate3d\('/);
  assert.match(placeDuringDrag[0], /style\.transform = 'translate3d\('/);
  assert.doesNotMatch(place[0] + placeDuringDrag[0], /style\.(?:left|top)\s*=/);
  assert.match(ttsSource, /if \(!els\.bar \|\| els\.bar\.classList\.contains\('is-placed'\)\) return;/);
  assert.match(ttsSource, /function glide\(now\)[\s\S]*?place\(x, y, false, limits\)/);
  assert.match(ttsSource, /return !!\(reducedMotion && reducedMotion\.matches\)/);
  assert.match(ttsSource, /if \(event\.matches\) commitDragInertiaForReducedMotion\(\)/);
  assert.match(ttsSource, /reducedMotion\.addEventListener\('change', reducedMotionListener\)/);

  assert.match(roadmapSource, /group\.addEventListener\('keydown'[\s\S]*?togglePhaseSelection\(phase\.id, \{ animate: false \}\)/);
  assert.match(roadmapSource, /jump\.addEventListener\('change'[\s\S]*?selectPhase\(id, \{ updateHistory: true, animate: false \}\)/);
  assert.match(roadmapSource, /event\.key === 'Escape'[\s\S]*?clearSelection\(true, \{ animate: false \}\)/);
  assert.match(roadmapSource, /var keyboardTriggered = event\.detail === 0;[\s\S]*?animate: !keyboardTriggered/);
});

test('TTS continuation accepts canonical and legacy lesson routes under one route key', () => {
  const source = fs.readFileSync(path.join(__dirname, 'tts.js'), 'utf8');
  const routeKeySource = source.match(/function routeKey\(url\) \{[\s\S]*?\n  \}/);
  const continuationSource = source.match(/function isLessonContinuationLink\(link\) \{[\s\S]*?\n  \}/);
  assert.ok(routeKeySource, 'TTS route key helper is missing');
  assert.ok(continuationSource, 'TTS continuation helper is missing');

  const origin = 'https://aiengineeringfromscratch.com';
  const context = {
    URL,
    URLSearchParams,
    location: {
      href: origin + '/lesson?path=phases%2F00-setup-and-tooling%2F01-dev-environment',
      origin,
    },
  };
  vm.runInNewContext(
    `${routeKeySource[0]}\n${continuationSource[0]}\nthis.routeKey = routeKey; this.isLessonContinuationLink = isLessonContinuationLink;`,
    context
  );

  const query = 'path=phases%2F00-setup-and-tooling%2F01-dev-environment&learningPath=software-engineering-fundamentals';
  assert.equal(context.routeKey(origin + '/lesson.html?' + query), context.routeKey(origin + '/lesson?' + query));
  assert.equal(
    context.routeKey(origin + '/lesson?' + query),
    context.routeKey(origin + '/learn/setup-and-tooling/dev-environment?learningPath=software-engineering-fundamentals')
  );
  assert.equal(
    context.routeKey(origin + '/lesson?path=certifications%2Fclaude%2Flessons%2F01-intro'),
    '/lesson?path=certifications%2Fclaude%2Flessons%2F01-intro'
  );
  const link = href => ({ href, matches: selector => selector === '.lesson-nav-btn,.continue-link' });
  assert.equal(context.isLessonContinuationLink(link(origin + '/lesson?' + query)), true);
  assert.equal(context.isLessonContinuationLink(link(origin + '/lesson.html?' + query)), true);
  assert.equal(context.isLessonContinuationLink(link(origin + '/learn/math-foundations/vectors')), true);
  assert.equal(context.isLessonContinuationLink(link(origin + '/learn/math-foundations/vectors?lang=hi')), true);
  assert.equal(context.isLessonContinuationLink(link(origin + '/learn/math-foundations')), false);
  assert.equal(context.isLessonContinuationLink(link('https://example.com/learn/math-foundations/vectors')), false);
  assert.equal(context.isLessonContinuationLink(link(origin + '/certification?id=claude-architect')), false);
});

test('learning path query and Enter fallback open the first result predictably', () => {
  assert.equal(
    learningPathDestination('phases/13-tools-and-protocols/22-skills-and-agent-sdks', 'agent-skills'),
    '/learn/tools-and-protocols/skills-and-agent-sdks?learningPath=agent-skills'
  );
  assert.equal(resultIndexForEnter(-1, 5), 0);
  assert.equal(resultIndexForEnter(3, 5), 3);
  assert.equal(resultIndexForEnter(-1, 0), -1);
});

test('career lessons return to their exact learning paths guide without a fake catalog search', () => {
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');

  assert.match(lessonHtml, /var pathReturnHref = 'catalog\.html';/);
  assert.match(lessonHtml, /if \(learningPath\.kind === 'career-route'\)/);
  assert.match(lessonHtml, /pathReturnHref = 'learning-paths\.html#career-route-' \+ encodeURIComponent\(learningPath\.id\);/);
  assert.match(lessonHtml, /pathReturnLabel = 'Back to career route';/);
  assert.match(lessonHtml, /href="' \+ pathReturnHref \+ '">&larr; ' \+ pathReturnLabel/);
  assert.doesNotMatch(lessonHtml, /catalog\.html\?q=' \+ encodeURIComponent\(learningPath\.title/);
});

test('exact Agent Skills search ranks the focused path before individual lessons', () => {
  global.LEARNING_PATHS = [{
    id: 'agent-skills',
    title: 'Agent Skills Engineering',
    summary: 'A focused route.',
    estimatedMinutes: 570,
    lessons: [{ path: 'phases/13-tools-and-protocols/22-skills-and-agent-sdks' }],
  }];
  global.PHASES = [{
    id: 13,
    name: 'Tools and Protocols',
    lessons: [{
      name: 'Agent Skills: Portable Contract and Runtime Boundary',
      summary: 'Learn agent skills.',
      url: 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/phases/13-tools-and-protocols/22-skills-and-agent-sdks/',
    }],
  }];

  try {
    rebuildIndex();
    const [first] = search('Agent Skills');
    assert.equal(first.kind, 'learning-path');
    assert.equal(first.url, '/learn/tools-and-protocols/skills-and-agent-sdks?learningPath=agent-skills');
  } finally {
    delete global.LEARNING_PATHS;
    delete global.PHASES;
    rebuildIndex();
  }
});

test('lesson reader keeps learning-path context and renders a copyable full-depth install', () => {
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');

  assert.match(lessonHtml, /'mcp-engineering': 'model-context-protocol'/);
  assert.match(lessonHtml, /requestedLearningPathId = LEARNING_PATH_ID_ALIASES\[incomingLearningPathId\]/);
  assert.match(lessonHtml, /searchParams\.set\('learningPath', pathId\)/);
  assert.match(lessonHtml, /Lesson ' \+ \(focusedIndex \+ 1\) \+ ' of ' \+ focusedLessons\.length/);
  assert.match(lessonHtml, /prerequisitePaths: pathEntry/);
  assert.match(lessonHtml, /prerequisiteChecks: pathEntry/);
  assert.match(lessonHtml, /data-prerequisite-paths/);
  assert.match(lessonHtml, /learningPathEntryLocked/);
  assert.match(lessonHtml, /firstId = linkUnmetLearningPathCheckIds\(link\)\[0\]/);
  assert.match(lessonHtml, /data-learning-path-prerequisite-callout="true"/);
  assert.match(lessonHtml, /function linkUnmetLearningPathPrerequisitePaths\(link\)/);
  assert.match(lessonHtml, /function ensureLearningPathPrerequisiteCallout\(link\)/);
  assert.match(lessonHtml, /var pathCallout = button \? null : ensureLearningPathPrerequisiteCallout\(link\)/);
  assert.match(lessonHtml, /feedbackTarget\.scrollIntoView/);
  assert.match(lessonHtml, /feedbackTarget\.focus\(\)/);
  assert.match(lessonHtml, /var nextLocked = learningPathMode && learningPathEntryLocked\(next\)/);
  assert.match(
    lessonHtml,
    /data-learning-path-gate-label>'\s*\+\s*\(nextLocked\s*\?\s*'Locked'\s*:\s*'Next &rarr;'\)/
  );
  assert.doesNotMatch(lessonHtml, /\|\| \{ id: checkId, title: checkId, description: '' \}/);
  assert.match(lessonHtml, /learningPathPrerequisiteCallout\(nextRequired/);
  assert.match(lessonHtml, /--skill ' \+ skillName \+ ' --full-depth/);
  assert.match(lessonHtml, /class="output-btn output-install-copy"/);
  assert.match(lessonHtml, /class="output-btn output-install-toggle" type="button" aria-expanded="false" aria-controls="' \+ installId/);
  assert.match(lessonHtml, /btn\.setAttribute\('aria-expanded', expanded \? 'true' : 'false'\)/);
  assert.match(lessonHtml, /currentLessonIndex - 1/);
  assert.doesNotMatch(lessonHtml, /currentLessonIndex - 2/);
  assert.match(lessonHtml, /Requires a local clone/);
  assert.doesNotMatch(lessonHtml, /git rev-parse --show-toplevel/);
  assert.match(lessonHtml, /lessonQuizCorrectAnswers\[qid\] = q\.correct/);
  assert.doesNotMatch(lessonHtml, /data-correct=/);
  assert.match(lessonHtml, /In Codex use <code>check-understanding /);
  assert.match(lessonHtml, /\/check-understanding/);
  assert.match(lessonHtml, /Act on this lesson/);
  assert.match(lessonHtml, /data-checkpoint="read"/);
  assert.match(lessonHtml, /data-checkpoint="built"/);
  assert.match(lessonHtml, /data-checkpoint="ran"/);
  assert.match(lessonHtml, /data-checkpoint="evidence"/);
  assert.match(lessonHtml, /data-lesson-complete="true"/);
  assert.match(lessonHtml, /learningPath\.estimatedMinutes/);
  assert.match(lessonHtml, /entry\.checkpointEvidence/);
  assert.match(lessonHtml, /quickStart\.expectedEvidence/);
  assert.match(lessonHtml, /function repoRootCommand\(filename, path\)/);
  assert.equal((lessonHtml.match(/repoRootCommand\(file\.name, filePath\)/g) || []).length, 2);
  assert.match(lessonHtml, /\.code-card-run \{[\s\S]*?white-space: pre-wrap;[\s\S]*?overflow-wrap: anywhere;/);
  assert.doesNotMatch(lessonHtml, /\.code-card-run::-[a-z-]*scrollbar/);
  assert.match(lessonHtml, /\.output-cards,[\s\S]*?\.code-cards \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(lessonHtml, /\.code-card \{[\s\S]*?display: grid;[\s\S]*?grid-template-rows: auto minmax\(0, 1fr\) auto;[\s\S]*?height: 100%;/);
  assert.match(lessonHtml, /\.code-card-actions \{[\s\S]*?grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(lessonHtml, /\.code-cards:not\(\.single\) \.code-card:last-child:nth-child\(odd\) \{[\s\S]*?grid-column: 1 \/ -1;/);
  assert.match(lessonHtml, /\.output-card-heading \{[\s\S]*?display: flex;[\s\S]*?flex-wrap: wrap;/);
  assert.match(lessonHtml, /\.output-card-name \{[\s\S]*?overflow-wrap: anywhere;[\s\S]*?word-break: normal;/);
  assert.match(lessonHtml, /\.output-cards\.single \.output-card \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\) auto;[\s\S]*?align-items: center;/);
  assert.match(lessonHtml, /\.output-cards\.single \.output-actions \{[\s\S]*?grid-column: 2;[\s\S]*?grid-row: 1;[\s\S]*?margin-top: 0;/);
  assert.match(lessonHtml, /\.output-cards\.single \.output-card--stacked-actions \{[\s\S]*?grid-template-columns: minmax\(0, 1fr\);[\s\S]*?align-items: start;/);
  assert.match(lessonHtml, /\.output-cards\.single \.output-card--stacked-actions \.output-actions \{[\s\S]*?grid-column: 1;[\s\S]*?grid-row: auto;[\s\S]*?justify-content: flex-start;/);
  assert.match(lessonHtml, /var actionCount = 1 \+ \(bundleUrl \? 1 : 0\) \+ \(installHint \? 1 : 0\) \+ \(installCommand \? 1 : 0\);/);
  assert.match(lessonHtml, /actionCount > 2 \? ' output-card--stacked-actions' : ''/);
  assert.match(lessonHtml, /\.output-cards\.single \.output-install-hint \{[\s\S]*?grid-column: 1 \/ -1;/);
  assert.match(lessonHtml, /var visibleOutputs = Array\.isArray\(data\) \? data\.filter\(isRenderableOutput\) : \[\];/);
  assert.match(lessonHtml, /name\.charAt\(0\) !== '\.'/);
  assert.match(lessonHtml, /else if \(isMarkdownOutput\(file\)\)/);
  assert.match(lessonHtml, /data-output-description=/);
  assert.match(lessonHtml, /if \(!response\.ok\) throw new Error\('fetch-failed'\)/);
  assert.doesNotMatch(lessonHtml, /extractFrontmatterDesc/);
  assert.doesNotMatch(lessonHtml, /id="desc-/);
  assert.match(lessonHtml, /@media \(max-width: 768px\) \{[\s\S]*?\.output-cards,[\s\S]*?\.code-cards \{ grid-template-columns: 1fr; \}/);
  assert.match(lessonHtml, /@media \(max-width: 480px\) \{[\s\S]*?\.code-card-actions,[\s\S]*?\.output-actions \{[\s\S]*?grid-template-columns: 1fr;/);
  assert.match(lessonHtml, /Run from the repository root, the folder containing README\.md/);
  assert.match(lessonHtml, /Run copied commands from the repository root, the directory containing README\.md and phases\//);
  assert.doesNotMatch(lessonHtml, /shell is anywhere inside the repository/);
  assert.doesNotMatch(lessonHtml, /inferLearningPath/);
  assert.match(lessonHtml, /\? findLearningPath\(requestedLearningPathId\)/);
  assert.match(lessonHtml, /'">Phase view<\/a><\/div>'/);
  assert.match(lessonHtml, /A code fence is not automatically a runnable program/);
  assert.match(lessonHtml, /var fetchOptions = localPreview \? \{ cache: 'no-store' \} : undefined/);
  assert.match(lessonHtml, /fetch\(primary, fetchOptions\)/);
  assert.doesNotMatch(lessonHtml, /<script src="figures(?:\.js|-)/);
  assert.match(lessonHtml, /<script src="figure-manifest\.js/);
  assert.match(lessonHtml, /import\('https:\/\/cdn\.jsdelivr\.net\/npm\/mermaid@11/);
});

test('MCP lesson labs override legacy figures with modern inspectable protocol outcomes', () => {
  const root = path.resolve(__dirname, '..');
  const manifest = buildFigureProviderManifest(root, __dirname);
  const moduleSource = fs.readFileSync(path.join(__dirname, 'figures-mcp.js'), 'utf8');
  const legacyIndex = manifest.providerOrder.indexOf('figures-tools3.js');
  const mcpIndex = manifest.providerOrder.indexOf('figures-mcp.js');

  assert.ok(legacyIndex >= 0);
  assert.ok(mcpIndex > legacyIndex);
  assert.deepEqual(manifest.providersByFigure['t3-dispatch-loop'], [
    'figures-tools3.js',
    'figures-mcp.js',
  ]);
  assert.equal(manifest.providersByFigure['mcp-tool-call'].at(-1), 'figures-mcp.js');

  const expectedFigureIds = [
    'mcp-tool-call',
    't3-dispatch-loop',
    'tp-client-merge',
    'tp-transport-handshake',
    't3-primitive-sort',
    't3-sampling-flip',
    't3-roots-boundary',
    'tp-task-lifecycle',
    't3-ui-sandbox',
    'tp-tool-poisoning',
    't3-scope-stepup',
    't3-gateway-funnel',
    't3-jwks-rotate',
    'mcp-contract-pipeline',
    'mcp-reliability-race',
    'mcp-registry-admission',
    'mcp-conformance-operations',
  ].sort();
  const logic = loadMcpLabLogic();
  assert.deepEqual(logic.registeredFigureIds, expectedFigureIds);

  assert.doesNotMatch(moduleSource, /repeatCount\s*[:=]/);
  assert.doesNotMatch(moduleSource, /rpcRequest\([^)]*notifications\/progress/);
  assert.doesNotMatch(moduleSource, /httpStatus:\s*202|HTTP 202|202 Accepted|accept-no-response/);
  assert.match(moduleSource, /el\('figure'/);
  assert.match(moduleSource, /el\('figcaption'/);
  assert.match(moduleSource, /'aria-live': 'polite'/);
  assert.match(moduleSource, /'aria-pressed'/);
  assert.match(moduleSource, /prefers-reduced-motion:reduce/);
  assert.match(moduleSource, /@media\(max-width:640px\)/);
  assert.match(moduleSource, /\.mcp-lab__scenario,\.mcp-lab__choice,\.mcp-lab__action\{transition:transform var\(--motion-press,160ms\) var\(--ease-out/);
  assert.match(moduleSource, /\.mcp-lab__stage\{transition:transform var\(--motion-drawer,250ms\) var\(--ease-in-out/);
  assert.match(moduleSource, /opacity var\(--motion-feedback,180ms\) var\(--ease-out/);
  assert.match(moduleSource, /var stageViews = \[\]/);
  assert.match(moduleSource, /if \(stageViews\[index\]\) return stageViews\[index\]/);
  assert.match(moduleSource, /pipeline\.appendChild\(node\)/);
  assert.match(moduleSource, /stageView\.node\.hidden = false/);
  assert.doesNotMatch(moduleSource, /pipeline\.(?:replaceChildren|innerHTML\s*=|textContent\s*=)/);

  for (const figureId of expectedFigureIds) {
    const host = logic.renderFigure(figureId);
    const figures = logic.findAll(host, node => node.tagName === 'FIGURE');
    assert.equal(figures.length, 1, `${figureId} must render one semantic figure`);
    const figure = figures[0];
    const captions = logic.findAll(figure, node => node.tagName === 'FIGCAPTION');
    assert.equal(captions.length, 1, `${figureId} must render one figcaption`);
    assert.ok(captions[0].textContent.trim(), `${figureId} must explain its outcome`);
    const titleId = figure.getAttribute('aria-labelledby');
    assert.ok(titleId && logic.document.getElementById(titleId), `${figureId} must label its figure`);

    const verdict = logic.findAll(figure, node => node.getAttribute && node.getAttribute('class') === 'mcp-lab__verdict')[0];
    assert.equal(verdict.getAttribute('role'), 'status');
    assert.equal(verdict.getAttribute('aria-live'), 'polite');
    assert.equal(verdict.getAttribute('aria-atomic'), 'true');

    const scenarioButtons = logic.findAll(figure, node =>
      node.tagName === 'BUTTON' && String(node.className).split(/\s+/).includes('mcp-lab__scenario')
    );
    assert.ok(scenarioButtons.length > 1, `${figureId} must expose multiple scenarios`);
    assert.equal(scenarioButtons[0].getAttribute('aria-pressed'), 'true');
    assert.equal(scenarioButtons[1].getAttribute('aria-pressed'), 'false');
    scenarioButtons[1].click();
    assert.equal(scenarioButtons[0].getAttribute('aria-pressed'), 'false');
    assert.equal(scenarioButtons[1].getAttribute('aria-pressed'), 'true');

    const action = logic.findAll(figure, node =>
      node.tagName === 'BUTTON' && String(node.className).split(/\s+/).includes('mcp-lab__action')
    )[0];
    const runBefore = figure.getAttribute('data-run');
    action.click();
    assert.notEqual(figure.getAttribute('data-run'), runBefore);
    assert.ok(verdict.getAttribute('data-announced'));
  }

  const styles = logic.document.getElementById('mcp-lab-styles');
  assert.ok(styles, 'rendering must install the MCP lab styles');
  assert.match(styles.textContent, /@media\(max-width:640px\)/);
  assert.match(styles.textContent, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(styles.textContent, /transform:none!important/);
  assert.equal(
    logic.document.head.children.filter(child => child.id === 'mcp-lab-styles').length,
    1,
    'rendering many labs must not duplicate the style element'
  );
});

test('MCP evaluators expose each protocol boundary in its owning scenario', () => {
  const logic = loadMcpLabLogic();
  const byId = (entries, id) => entries.find(entry => entry.id === id);

  const discovery = plainMcpValue(logic.evaluateRequestScenario(byId(logic.requestScenarios, 'discover')));
  assert.equal(discovery.evidence.request.body.method, 'server/discover');
  assert.equal(discovery.evidence.request.body.params._meta['io.modelcontextprotocol/protocolVersion'], '2026-07-28');
  assert.deepEqual(discovery.evidence.request.body.params._meta['io.modelcontextprotocol/clientCapabilities'], { tools: {} });
  assert.equal(discovery.evidence.request.body.params._meta['io.modelcontextprotocol/clientInfo'].name, 'course-host');
  assert.equal(discovery.evidence.request.headers['MCP-Protocol-Version'], '2026-07-28');
  assert.equal(discovery.evidence.request.headers['Mcp-Method'], 'server/discover');
  assert.deepEqual(discovery.evidence.response.body.result.supportedVersions, ['2026-07-28']);
  assert.equal(discovery.evidence.response.body.result._meta['io.modelcontextprotocol/serverInfo'].name, 'notes-replica-b');

  const subscription = plainMcpValue(logic.evaluateTransport(byId(logic.transportScenarios, 'listen')));
  assert.equal(subscription.evidence.request.body.method, 'subscriptions/listen');
  assert.equal(subscription.evidence.response.events[0].params._meta['io.modelcontextprotocol/subscriptionId'], 'listen-1');

  const retry = plainMcpValue(logic.evaluateRetry(byId(logic.retryScenarios, 'valid')));
  assert.equal(retry.evidence.firstResponse.result.resultType, 'input_required');
  assert.ok(retry.evidence.firstResponse.result.inputRequests.pick_files);
  assert.ok(retry.evidence.retryRequest.params.inputResponses.pick_files);
  assert.equal(retry.evidence.retryRequest.params.requestState, retry.evidence.firstResponse.result.requestState);
  assert.equal(retry.evidence.finalResponse.result.resultType, 'complete');
  assert.deepEqual(retry.evidence.finalResponse.result.structuredContent.filesUsed, ['README.md', 'server.py', 'docs/intro.md']);

  const completion = plainMcpValue(logic.evaluateContract(byId(logic.contractScenarios, 'completion')));
  assert.equal(completion.evidence.callRequest.method, 'completion/complete');
  const cursor = plainMcpValue(logic.evaluateContract(byId(logic.contractScenarios, 'cursor')));
  assert.equal(cursor.evidence.callResponse.result.nextCursor, 'cur_J9opaque');
  assert.equal(cursor.evidence.continuationRequest.params.cursor, 'cur_J9opaque');

  const taskInput = plainMcpValue(logic.evaluateTask(byId(logic.taskScenarios, 'input')));
  assert.equal(taskInput.evidence.request.method, 'tasks/get');
  assert.ok(taskInput.evidence.response.result.inputRequests.approve_outline);
  const taskUpdate = plainMcpValue(logic.evaluateTask(byId(logic.taskScenarios, 'update')));
  assert.equal(taskUpdate.evidence.request.method, 'tasks/update');
  assert.equal(taskUpdate.evidence.request.params.inputResponses.approve_outline.action, 'accept');
  const taskCancelled = plainMcpValue(logic.evaluateTask(byId(logic.taskScenarios, 'cancelled')));
  assert.equal(taskCancelled.evidence.request.method, 'tasks/cancel');
  assert.equal(taskCancelled.evidence.after.status, 'cancelled');

  const app = plainMcpValue(logic.evaluateApp(byId(logic.appScenarios, 'lifecycle')));
  const descriptor = app.evidence.toolDiscovery.result.tools[0];
  assert.equal(descriptor._meta.ui.resourceUri, 'ui://notes/timeline.html');
  assert.equal(app.evidence.uiResourceRead.params.uri, descriptor._meta.ui.resourceUri);
  assert.deepEqual(app.evidence.bridge.map(message => message.method).filter(Boolean), [
    'ui/initialize',
    'ui/notifications/initialized',
  ]);

  const collision = plainMcpValue(logic.evaluateMerge(byId(logic.mergeScenarios, 'collision'), 'prefix'));
  assert.deepEqual(collision.evidence.collisions, ['search']);
  assert.equal(collision.evidence.canonicalRouteTable['issues/search'].peer, 'issues');

  const oauth = plainMcpValue(logic.evaluateOAuth(byId(logic.oauthScenarios, 'valid')));
  assert.equal(oauth.evidence.boundaryValues.protectedResource, oauth.evidence.boundaryValues.requestedResource);
  assert.equal(oauth.evidence.boundaryValues.tokenAudience, oauth.evidence.boundaryValues.requestedResource);
  assert.equal(oauth.evidence.boundaryValues.returnedIss, oauth.evidence.boundaryValues.authorizationServer);
  const opaque = plainMcpValue(logic.evaluateJwks(byId(logic.jwksScenarios, 'opaque')));
  assert.equal(opaque.evidence.token.format, 'opaque');
  assert.match(opaque.evidence.actions.join(' '), /introspection/);
  const singleflight = plainMcpValue(logic.evaluateJwks(byId(logic.jwksScenarios, 'singleflight')));
  assert.match(singleflight.evidence.actions.join(' '), /singleflightRefresh/);

  const drift = plainMcpValue(logic.evaluateDrift(byId(logic.driftScenarios, 'aligned')));
  assert.equal(drift.evidence.identityRule, 'display name and serverInfo are not security identity');
  const conformance = plainMcpValue(logic.evaluateConformance(byId(logic.conformanceScenarios, 'unknown-result'), 'differential'));
  assert.equal(conformance.kind, 'nonconformant');
  assert.deepEqual(conformance.evidence.normalizedDiff.map(entry => entry.path), ['$.decision', '$.normalized']);
});

test('every Agent Skills figure mounts through the shared lesson runtime', () => {
  const rootPath = path.resolve(__dirname, '..');
  const manifest = buildFigureProviderManifest(rootPath, __dirname);
  const figureIds = Object.entries(manifest.providersByFigure)
    .filter(([, providers]) => providers.at(-1) === 'figures-agent-skills.js')
    .map(([figureId]) => figureId)
    .sort();
  assert.equal(figureIds.length, 19);

  const runtime = loadFigureRuntime({ reducedMotion: true });
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, 'figures-agent-skills.js'), 'utf8'),
    {
      console,
      document: runtime.window.document,
      window: runtime.window,
    },
    { filename: path.join(__dirname, 'figures-agent-skills.js') }
  );

  const hosts = figureIds.map(figureId => {
    const host = runtime.element('div');
    host.dataset.figure = figureId;
    return host;
  });
  const root = runtime.element('article');
  root.querySelectorAll = selector => selector === '.lesson-figure[data-figure]' ? hosts : [];
  runtime.window.mountLessonFigures(root);

  const findDescendant = (node, predicate) => {
    if (predicate(node)) return node;
    for (const child of node.children || []) {
      const match = findDescendant(child, predicate);
      if (match) return match;
    }
    return null;
  };

  for (const host of hosts) {
    assert.equal(host.dataset.lfMounted, '1', `${host.dataset.figure} did not mount`);
    assert.ok(
      findDescendant(host, node => node.className === 'asf-shell'),
      `${host.dataset.figure} did not render its staged shell`
    );
    const range = findDescendant(host, node => node.className === 'asf-range');
    assert.ok(range, `${host.dataset.figure} did not render its step control`);
    assert.match(range.getAttribute('aria-valuetext'), /^Step \d+ of \d+:/);
  }

  runtime.window.AIFSFigureRuntime.disposeRoot(root);
});

test('lesson figures never animate a color through CSS var() values', () => {
  const manifest = buildFigureProviderManifest(path.resolve(__dirname, '..'), __dirname);
  const runtime = loadFigureRuntime({ reducedMotion: true });
  const context = { console, document: runtime.window.document, window: runtime.window };
  for (const provider of manifest.providerOrder) {
    const file = path.join(__dirname, provider);
    vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }

  const colorAttributes = new Set(['fill', 'stroke', 'stop-color', 'color', 'flood-color', 'lighting-color']);
  const offenders = new Set();
  const visit = (figureId, node) => {
    const attribute = node.getAttribute ? node.getAttribute('attributeName') : null;
    if (colorAttributes.has(attribute)) {
      const values = ['values', 'from', 'to'].map(name => node.getAttribute(name) || '').join(';');
      if (values.includes('var(')) offenders.add(`${figureId} animates ${attribute} through var()`);
    }
    for (const child of node.children || []) visit(figureId, child);
  };

  const figures = Object.entries(runtime.window.LESSON_FIGURES);
  let mounted = 0;
  for (const [figureId, figure] of figures) {
    const host = runtime.element('div');
    try {
      figure(host, {});
    } catch {
      continue;
    }
    mounted++;
    visit(figureId, host);
  }

  assert.ok(mounted >= figures.length * 0.95, `only ${mounted} of ${figures.length} figures mounted in the test DOM`);
  assert.deepEqual([...offenders], []);
});

test('figure manifest deterministically routes only providers needed by lesson figure IDs', () => {
  const root = path.resolve(__dirname, '..');
  const first = buildFigureProviderManifest(root, __dirname);
  const second = buildFigureProviderManifest(root, __dirname);
  const usedIds = discoverUsedFigureIds(root);

  assert.deepEqual(first, second);
  assert.deepEqual(first.providerOrder, discoverFigureProviderOrder(__dirname));
  assert.deepEqual(first.providerOrder.slice(0, FIGURE_PROVIDER_ORDER.length), FIGURE_PROVIDER_ORDER);
  assert.equal(
    first.providerVersions['figures.js'],
    crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'figures.js'), 'utf8')).digest('hex').slice(0, 12)
  );
  assert.ok(usedIds.length > 500);
  assert.ok(Object.keys(first.providersByFigure).length < usedIds.length, 'runtime-local figures should not load a provider');
  assert.deepEqual(first.providersByFigure['tokenizer-bpe'], ['figures.js']);
  for (const id of ['google-40-project-setup', 'google-41-compute-fit', 'google-42-data-placement',
    'google-43-network-plan', 'google-44-operations', 'google-45-iam', 'google-46-mcp-release']) {
    assert.deepEqual(first.providersByFigure[id], ['figures-google-certifications.js']);
  }
  const awsIds = usedIds.filter(id => /^aws-\d{2}-/.test(id));
  for (let number = 0; number < 10; number++) {
    const prefix = `aws-${String(number).padStart(2, '0')}-`;
    const matches = awsIds.filter(id => id.startsWith(prefix));
    assert.equal(matches.length, 1, prefix);
    assert.deepEqual(first.providersByFigure[matches[0]], ['figures-aws.js']);
  }
  const cloudOps = parseCertifications().tracks.find(track => track.id === 'aws-soa-c03');
  for (const { path: lessonPath } of cloudOps.lessons) {
    const id = 'aws-' + path.basename(lessonPath);
    assert.ok(usedIds.includes(id), id);
    assert.deepEqual(first.providersByFigure[id], ['figures-aws.js']);
  }
  const sapIds = usedIds.filter(id => /^aws-1(?:5\d|6[0-7])-/.test(id));
  assert.equal(sapIds.length, 18);
  for (const id of sapIds) {
    assert.deepEqual(first.providersByFigure[id], ['figures-aws.js']);
  }
  const practitionerIds = awsIds.filter(id => /^aws-(4[0-9]|5[0-4])-/.test(id));
  assert.equal(practitionerIds.length, 15);
  for (const id of practitionerIds) {
    assert.deepEqual(first.providersByFigure[id], ['figures-aws-ai-practitioner.js']);
  }

  for (let number = 100; number <= 121; number++) {
    const prefix = `aws-${number}-`;
    const matches = usedIds.filter(id => id.startsWith(prefix));
    assert.equal(matches.length, 1, prefix);
    assert.deepEqual(first.providersByFigure[matches[0]], ['figures-aws.js']);
  }
  for (let number = 130; number < 150; number++) {
    const matches = usedIds.filter(id => id.startsWith(`aws-${number}-`));
    assert.equal(matches.length, 1, `aws-${number}-`);
    assert.deepEqual(first.providersByFigure[matches[0]], ['figures-aws.js']);
  }
  for (const providers of Object.values(first.providersByFigure)) {
    const indexes = providers.map(provider => first.providerOrder.indexOf(provider));
    assert.deepEqual(indexes, [...indexes].sort((a, b) => a - b));
  }

  const manifestSource = serializeFigureProviderManifest(first);
  for (let number = 220; number <= 233; number++) {
    const prefix = `aws-${number}-`;
    const matches = usedIds.filter(id => id.startsWith(prefix));
    assert.equal(matches.length, 1, prefix);
    assert.deepEqual(first.providersByFigure[matches[0]], ['figures-aws.js']);
  }
  const manifestVersion = crypto.createHash('sha256').update(manifestSource).digest('hex').slice(0, 12);
  const runtimeSource = fs.readFileSync(path.join(__dirname, 'lesson-figures.js'), 'utf8');
  const runtimeVersion = crypto.createHash('sha256').update(runtimeSource).digest('hex').slice(0, 12);
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  assert.match(manifestSource, /window\.AIFS_FIGURE_PROVIDER_VERSIONS =/);
  assert.match(lessonHtml, new RegExp(`lesson-figures\\.js\\?v=${runtimeVersion}`));
  assert.match(lessonHtml, new RegExp(`figure-manifest\\.js\\?v=${manifestVersion}`));
});

test('new figure provider modules are appended deterministically without disturbing legacy order', t => {
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-figure-providers-'));
  t.after(() => fs.rmSync(siteDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(siteDir, 'figures.js'), '');
  fs.writeFileSync(path.join(siteDir, 'figures-zeta.js'), '');
  fs.writeFileSync(path.join(siteDir, 'figures-agent-skills.js'), '');
  fs.writeFileSync(path.join(siteDir, 'lesson-figures.js'), '');

  assert.deepEqual(discoverFigureProviderOrder(siteDir, ['figures.js']), [
    'figures.js',
    'figures-agent-skills.js',
    'figures-zeta.js',
  ]);
});

test('completion listeners see only saved work and can retry after a failed write', () => {
  const { api, storage } = loadProgressRuntime();
  const lesson = 'phases/00-setup-and-tooling/01-dev-environment';
  const snapshots = [];
  api.onChange(state => snapshots.push([...api.completedLessonPaths(state)]));
  const fail = () => { throw new Error('Storage unavailable'); };
  storage.set = fail;
  api.markLessonComplete(lesson);
  delete storage.set;
  api.markLessonComplete(lesson);
  storage.set = fail;
  api.unmarkLessonComplete(lesson);
  storage.delete = fail;
  api.reset();
  delete storage.set;
  api.unmarkLessonComplete(lesson);
  assert.deepEqual(snapshots, [[], [lesson], [lesson], [lesson], []]);
});

test('a completion already saved in another tab refreshes listeners without writing over it', () => {
  const key = 'aifs:progress:v2';
  const { api, storage } = loadProgressRuntime();
  const lesson = 'phases/00-setup-and-tooling/01-dev-environment';
  const updates = [];
  api.onChange(state => updates.push([...api.completedLessonPaths(state)]));
  const otherTab = JSON.stringify({ schemaVersion: 2, lessons: { [lesson]: { completedAt: 100 } } });
  storage.set(key, otherTab);
  assert.equal(api.markLessonComplete(lesson), true);
  assert.equal(storage.get(key), otherTab);
  storage.delete(key);
  assert.equal(api.unmarkLessonComplete(lesson), true);
  assert.equal(storage.has(key), false);
  assert.deepEqual(updates, [[lesson], []]);
});

test('a temporary read error keeps the last good progress without overwriting newer work', () => {
  const { api, storage } = loadProgressRuntime();
  const key = 'aifs:progress:v2';
  const first = 'phases/00-setup-and-tooling/01-dev-environment';
  const next = 'phases/00-setup-and-tooling/02-terminal';
  api.recordVisit(first);
  assert.equal(api.markLessonComplete(first), true);
  const otherTab = JSON.parse(storage.get(key));
  otherTab.lessons[first].quizPassedAt = 123;
  storage.set(key, JSON.stringify(otherTab));
  const updates = [];
  api.onChange(state => updates.push([...api.completedLessonPaths(state)]));
  storage.get = () => { throw new Error('Read blocked'); };
  assert.equal(api.markLessonComplete(next), false);
  assert.equal(api.unmarkLessonComplete(first), false);
  assert.deepEqual(updates, [[first], [first]]);
  assert.equal(api.lastVisited('phases/'), first);
  delete storage.get;
  assert.equal(api.markLessonComplete(next), true);
  assert.equal(api.getLessonProgress(first).quizPassedAt, 123);
  assert.deepEqual([...api.completedLessonPaths()], [first, next]);
  storage.delete(key);
  assert.deepEqual([...api.completedLessonPaths()], []);
});

test('progress v2 migrates quiz completion and keeps workflow checkpoints distinct', () => {
  const lesson = 'phases/13-tools-and-protocols/06-mcp-fundamentals';
  const legacy = JSON.stringify({
    lessons: {
      [lesson]: {
        answers: { q1: { picked: 1, correct: true, t: 100 } },
        completedAt: 200,
        visitedAt: 50,
      },
    },
    updatedAt: 200,
  });
  const migrated = loadProgressRuntime({ 'aifs:progress:v1': legacy });
  const historical = migrated.api.getLessonProgress(lesson);
  assert.equal(historical.completedAt, 200);
  assert.equal(historical.quizPassedAt, 200);
  assert.equal(historical.completionSource, 'migrated-v1');
  assert.equal(JSON.parse(migrated.storage.get('aifs:progress:v2')).schemaVersion, 2);

  const fresh = loadProgressRuntime();
  fresh.api.recordVisit(lesson);
  fresh.api.setCheckpoint(lesson, 'read', true);
  fresh.api.setCheckpoint(lesson, 'built', true);
  fresh.api.setCheckpoint(lesson, 'ran', true);
  fresh.api.setCheckpoint(lesson, 'evidence', true);
  fresh.api.markQuizPassed(lesson);
  assert.equal(fresh.api.isLessonComplete(lesson), false);
  assert.ok(fresh.api.getLessonProgress(lesson).quizPassedAt);
  assert.ok(fresh.api.getLessonProgress(lesson).checkpoints.evidenceAt);
  fresh.api.markLessonComplete(lesson, 'learner');
  fresh.api.unmarkQuizPassed(lesson);
  assert.equal(fresh.api.isLessonComplete(lesson), true);
  assert.equal(fresh.api.getLessonProgress(lesson).quizPassedAt, null);
});

test('figure toolkit sizes and wraps labels and hides a mover until it starts', () => {
  const runtime = loadFigureRuntime();
  const { LF } = runtime.window;

  assert.equal(LF.textWidth('policy check', 10), 72);
  assert.ok(Math.abs(LF.textWidth('policy check', 10, true) - 64.8) < 1e-9);
  assert.deepEqual(Array.from(LF.wrapText('answer cites file and line from the top chunk', 10, 120)), ['answer cites file', 'and line from the', 'top chunk']);
  assert.deepEqual(Array.from(LF.wrapText('unbreakable_identifier_that_is_wider', 10, 60)), ['unbreakable_identifier_that_is_wider']);
  assert.deepEqual(Array.from(LF.wrapText('', 10, 60)), []);
  for (const line of LF.wrapText('registers: a in rdi, b in rsi, c in rdx, d in rcx, e in r8, f in r9', 9.5, 150)) {
    assert.ok(LF.textWidth(line, 9.5) <= 150, line);
  }

  const dot = runtime.element('circle');
  assert.equal(LF.hold(dot, 1.2), dot);
  assert.equal(dot.getAttribute('opacity'), '0');
  assert.equal(dot.children.length, 1);
  assert.equal(dot.children[0].getAttribute('begin'), '1.2s');
  assert.equal(dot.children[0].getAttribute('to'), '1');
});

test('lesson figure runtime mounts once and disposes its animation frame and control', () => {
  const runtime = loadFigureRuntime();
  const host = runtime.element('div');
  host.dataset.figure = 'runtime-test';
  const root = runtime.element('article');
  root.querySelectorAll = selector => selector === '.lesson-figure[data-figure]' ? [host] : [];
  let staticFrames = 0;

  runtime.window.LF.register({
    'runtime-test': figureHost => {
      runtime.window.LF.autoplay(figureHost, () => { staticFrames++; }, 1000, { staticT: 0.5 });
    },
  });
  runtime.window.mountLessonFigures(root);
  runtime.window.mountLessonFigures(root);

  assert.equal(staticFrames, 1, 'a mounted host must not receive a duplicate SVG loop');
  assert.equal(host.dataset.lfMounted, '1');
  const tools = host.children.find(child => child.className === 'lf-tools');
  assert.ok(tools);
  const control = tools.children.find(child => child.className === 'lf-motion-toggle');
  assert.ok(control);
  assert.equal(control.getAttribute('aria-pressed'), 'false');
  assert.equal(runtime.scheduledFrames.size, 1);

  runtime.dispatchWindow('beforeprint');
  assert.equal(staticFrames, 2);
  assert.equal(runtime.scheduledFrames.size, 0);
  runtime.dispatchWindow('afterprint');
  assert.equal(runtime.scheduledFrames.size, 1);

  control.click();
  assert.equal(control.getAttribute('aria-pressed'), 'true');
  assert.equal(runtime.scheduledFrames.size, 0);
  runtime.window.AIFSFigureRuntime.disposeRoot(root);
  assert.equal(host.dataset.lfMounted, undefined);
  assert.equal(host.children.includes(control), false);
  assert.ok(runtime.cancelledFrames() >= 1);
});

test('reduced motion holds SMIL figures on a meaningful static frame', () => {
  const runtime = loadFigureRuntime({ reducedMotion: true });
  const host = runtime.element('div');
  host.dataset.figure = 'smil-test';
  const svg = runtime.element('svg');
  let staticTime = null;
  let pauses = 0;
  svg.setCurrentTime = value => { staticTime = value; };
  svg.pauseAnimations = () => { pauses++; };
  svg.unpauseAnimations = () => {};
  host.querySelector = selector => selector === 'svg' ? svg : null;
  host.querySelectorAll = selector => {
    if (selector === 'svg') return [svg];
    if (selector.includes('repeatCount="indefinite"')) return [{}];
    return [];
  };
  const root = runtime.element('article');
  root.querySelectorAll = selector => selector === '.lesson-figure[data-figure]' ? [host] : [];
  runtime.window.LF.register({ 'smil-test': figureHost => figureHost.appendChild(svg) });

  runtime.window.mountLessonFigures(root);

  assert.equal(staticTime, 1.5);
  assert.ok(pauses >= 1);
  const tools = host.children.find(child => child.className === 'lf-tools');
  assert.ok(tools);
  const control = tools.children.find(child => child.className === 'lf-motion-toggle');
  assert.ok(control);
  assert.equal(control.disabled, true);
  assert.equal(control.textContent, 'Motion reduced');
  assert.equal(control.getAttribute('aria-label'), 'Animation disabled because reduced motion is enabled');
  assert.equal(runtime.scheduledFrames.size, 0);
});

test('MCP contract evaluator follows empty cursors and validates every structuredContent JSON type', () => {
  const logic = loadMcpLabLogic();
  const scenario = id => logic.contractScenarios.find(entry => entry.id === id);

  const emptyCursor = plainMcpValue(logic.evaluateContract(scenario('empty-cursor')));
  assert.equal(emptyCursor.kind, 'valid-complete');
  assert.equal(emptyCursor.tone, 'pass');
  assert.equal(emptyCursor.evidence.callResponse.result.nextCursor, '');
  assert.equal(emptyCursor.evidence.validation.cursorPresent, true);
  assert.equal(emptyCursor.evidence.validation.follow, true);
  assert.equal(emptyCursor.evidence.continuationRequest.params.cursor, '');
  assert.match(emptyCursor.verdict, /even when it is the empty string/i);

  const scalar = plainMcpValue(logic.evaluateContract(scenario('scalar')));
  assert.equal(scalar.kind, 'valid-complete');
  assert.equal(scalar.tone, 'pass');
  assert.equal(scalar.evidence.authoredDefinition.outputSchema.type, 'string');
  assert.equal(typeof scalar.evidence.callResponse.result.structuredContent, 'string');
  assert.equal(scalar.evidence.validation.outputSchemaMatched, true);
  assert.match(scalar.verdict, /any JSON value/i);

  const mismatch = plainMcpValue(logic.evaluateContract(scenario('schema')));
  assert.equal(mismatch.kind, 'protocol-error');
  assert.equal(mismatch.tone, 'fail');
  assert.equal(mismatch.evidence.callResponse.result.isError, true);
  assert.equal(mismatch.evidence.validation.valid, false);
  assert.equal(mismatch.evidence.validation.outputSchemaMatched, false);
  assert.match(mismatch.verdict, /does not waive outputSchema/i);

  const toolError = plainMcpValue(logic.evaluateContract(scenario('tool-error')));
  assert.equal(toolError.kind, 'tool-error');
  assert.equal(toolError.evidence.callResponse.result.isError, true);
  assert.equal(toolError.evidence.validation.valid, true);
  assert.equal(toolError.evidence.validation.outputSchemaMatched, true);
});

test('MCP progress is server-to-client and every reliability Task snapshot is complete', () => {
  const logic = loadMcpLabLogic();
  const byId = (entries, id) => entries.find(entry => entry.id === id);

  assert.ok(logic.requestScenarios.every(scenario => scenario.method !== 'notifications/progress'));
  assert.ok(logic.requestScenarios.every(scenario => scenario.idValue !== null));
  assert.ok(logic.transportScenarios.every(scenario => scenario.mode !== 'notification'));
  assert.ok(logic.dispatchScenarios.every(scenario => scenario.id !== 'notification'));

  const resourceRead = plainMcpValue(logic.evaluateRequestScenario(byId(logic.requestScenarios, 'resource-read')));
  assert.equal(resourceRead.tone, 'pass');
  assert.equal(resourceRead.evidence.request.body.method, 'resources/read');
  assert.equal(resourceRead.evidence.response.body.id, resourceRead.evidence.request.body.id);

  const stream = plainMcpValue(logic.evaluateTransport(byId(logic.transportScenarios, 'request-sse')));
  assert.equal(stream.evidence.request.body.method, 'tools/call');
  assert.equal(stream.evidence.response.progressDirection, 'server-to-client on the request-scoped response');
  assert.equal(stream.evidence.response.events[0].method, 'notifications/progress');
  assert.equal(stream.evidence.response.events[0].params.progressToken, stream.evidence.request.body.params._meta.progressToken);
  assert.equal(stream.evidence.response.events[1].id, stream.evidence.request.body.id);

  const conformance = plainMcpValue(logic.evaluateConformance(byId(logic.conformanceScenarios, 'request-progress'), 'differential'));
  assert.equal(conformance.kind, 'conformant');
  assert.equal(conformance.tone, 'pass');
  assert.equal(conformance.evidence.input.request.method, 'tools/call');
  assert.equal(conformance.evidence.input.responseEvents[0].method, 'notifications/progress');
  assert.equal(conformance.evidence.input.responseEvents[0].params.progressToken, conformance.evidence.input.request.params._meta.progressToken);
  assert.equal(conformance.evidence.input.responseEvents[1].id, conformance.evidence.input.request.id);
  assert.equal(conformance.evidence.expected.normalized.progressDirection, 'server-to-client');

  const toolsListDispatch = plainMcpValue(logic.evaluateDispatch(byId(logic.dispatchScenarios, 'tools-list')));
  assert.equal(toolsListDispatch.kind, 'response');
  assert.equal(JSON.parse(toolsListDispatch.evidence.stdinLine).method, 'tools/list');
  assert.equal(toolsListDispatch.evidence.stdout.id, JSON.parse(toolsListDispatch.evidence.stdinLine).id);

  const taskSnapshots = [];
  const collectTaskSnapshots = value => {
    if (!value || typeof value !== 'object') return;
    if (typeof value.taskId === 'string' && typeof value.status === 'string') taskSnapshots.push(value);
    Object.values(value).forEach(collectTaskSnapshots);
  };
  for (const scenario of logic.reliabilityScenarios) {
    for (const operation of ['observe', 'request', 'task']) {
      collectTaskSnapshots(plainMcpValue(logic.evaluateReliability(scenario, operation)));
    }
  }
  assert.ok(taskSnapshots.length > 0, 'reliability evaluator did not expose any Task snapshots');
  for (const task of taskSnapshots) {
    assert.equal(typeof task.createdAt, 'string', `Task ${task.taskId} lacks createdAt`);
    assert.equal(typeof task.lastUpdatedAt, 'string', `Task ${task.taskId} lacks lastUpdatedAt`);
    assert.equal(typeof task.ttlMs, 'number', `Task ${task.taskId} lacks ttlMs`);
  }
});

test('MCP registry drift quarantines and deactivates only the drifted release', () => {
  const logic = loadMcpLabLogic();
  const scenario = logic.admissionScenarios.find(entry => entry.id === 'rollback');
  const result = plainMcpValue(logic.evaluateAdmission(scenario));

  assert.equal(result.kind, 'quarantined');
  assert.equal(result.tone, 'fail');
  assert.equal(result.evidence.computedState, 'quarantined');
  assert.equal(result.evidence.currentReleaseState.version, '4.0.0');
  assert.equal(result.evidence.currentReleaseState.quarantined, true);
  assert.equal(result.evidence.currentReleaseState.activeRouting, false);
  assert.match(result.evidence.currentReleaseState.quarantineReason, /descriptor digest/i);
  assert.equal(result.evidence.routingState.releaseVersion, '4.0.0');
  assert.equal(result.evidence.routingState.active, false);
  assert.equal(result.evidence.routingState.action, 'remove-from-active-routing');

  assert.notEqual(result.evidence.rollbackCandidate.version, result.evidence.currentReleaseState.version);
  assert.equal(result.evidence.rollbackCandidate.version, '3.9.2');
  assert.equal(result.evidence.rollbackCandidate.admissionState, 'admitted');
  assert.equal(result.evidence.rollbackCandidate.healthStatus, 'healthy');
  assert.equal(result.evidence.rollbackCandidate.rollbackEligible, true);
  assert.equal(result.evidence.rollbackCandidate.activeRouting, false);
  assert.equal(result.evidence.rollbackCandidate.activationRequires, 'explicit rollback decision');
  assert.match(result.verdict, /separately admitted, healthy 3\.9\.2 release/i);
});

test('lesson page includes completion panel and button contract', () => {
  const lessonHtml = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  assert.match(lessonHtml, /renderLessonCompletionPanel\(container\)/);
  assert.match(lessonHtml, /function mountLessonCompletionPanel/);
  assert.match(lessonHtml, /function renderLessonCompletionPanel/);
  assert.match(lessonHtml, /function syncLessonCompletionUi/);
  assert.match(lessonHtml, /Complete Lesson/);
  assert.match(lessonHtml, /Completed ✓/);
  assert.match(lessonHtml, /Mark as incomplete/);
  assert.match(lessonHtml, /\.ai-panel--complete/);
  assert.match(lessonHtml, /\.lesson-complete-btn/);
  assert.match(lessonHtml, /\.lesson-complete-btn\.is-completed/);
  assert.match(lessonHtml, /\.lesson-complete-btn:disabled\.is-completed/);
  assert.match(lessonHtml, /\.lesson-unmark-btn/);
  assert.match(lessonHtml, /completeBtn\.disabled = isDone/);
  assert.doesNotMatch(lessonHtml, /completeBtn\.setAttribute\('aria-pressed'/);
  assert.match(lessonHtml, /statusEl\.setAttribute\('data-state', 'complete'\)/);
  assert.match(lessonHtml, /statusEl\.setAttribute\('data-state', 'incomplete'\)/);
  assert.match(lessonHtml, /statusState !== \(isDone \? 'complete' : 'incomplete'\)/);

  const uiStrings = JSON.parse(fs.readFileSync(path.join(__dirname, 'ui-strings.json'), 'utf8'));
  for (const label of [
    'Complete Lesson',
    'Mark this lesson as completed to update your progress and continue through the curriculum.',
    'Completed ✓',
    'Mark as incomplete',
    'Lesson completed',
    'Mark lesson as complete',
    'Lesson marked as completed. Progress updated.',
    'Lesson marked as incomplete.',
  ]) {
    assert.ok(uiStrings.keys.includes(label), `${label} is missing from ui-strings.json`);
    for (const [lang, pinned] of Object.entries(uiStrings.overrides)) {
      assert.ok(pinned[label], `${label} has no ${lang} translation in ui-strings.json`);
    }
  }

  const runtime = loadProgressRuntime();
  const lesson = 'phases/01-math-foundations/01-scalar-derivatives';
  assert.equal(runtime.api.isLessonComplete(lesson), false);

  runtime.api.markLessonComplete(lesson, 'learner');
  assert.equal(runtime.api.isLessonComplete(lesson), true);
  const firstCompletedAt = runtime.api.getLessonProgress(lesson).completedAt;
  assert.ok(firstCompletedAt > 0);

  runtime.api.markLessonComplete(lesson, 'learner');
  assert.equal(runtime.api.getLessonProgress(lesson).completedAt, firstCompletedAt);

  runtime.api.unmarkLessonComplete(lesson);
  assert.equal(runtime.api.isLessonComplete(lesson), false);
  assert.equal(runtime.api.getLessonProgress(lesson).completedAt, null);
});

const CARD_LESSON = {
  path: 'phases/03-deep-learning-core/01-the-perceptron',
  title: 'The Perceptron',
  description: 'The Perceptron: The simplest neural network. One neuron, one decision boundary, and the rule that learns it.',
  context: { kind: 'course', phaseId: 3, phaseName: 'Deep Learning Core', type: 'Build', languages: 'Python' },
};
const CARD_STATS = { lessons: 99999, phases: 999, skills: 99999, prompts: 99999, terms: 99999, tracks: 999, projects: 9999, manuals: 999 };
function cardChunks(png) {
  const chunks = {};
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    const type = png.toString('ascii', offset + 4, offset + 8);
    chunks[type] = Buffer.concat([chunks[type] || Buffer.alloc(0), png.subarray(offset + 8, offset + 8 + length)]);
    offset += length + 12;
  }
  return chunks;
}

test('social cards render a deterministic 1200x630 palette PNG', () => {
  const spec = lessonCard(CARD_LESSON);
  const png = renderCard(spec);
  assert.deepEqual(renderCard(spec), png);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const chunks = cardChunks(png);
  assert.equal(chunks.IHDR.readUInt32BE(0), 1200);
  assert.equal(chunks.IHDR.readUInt32BE(4), 630);
  assert.deepEqual([...chunks.IHDR.subarray(8)], [8, 3, 0, 0, 0]);
  const colors = chunks.PLTE.length / 3;
  const rows = zlib.inflateSync(chunks.IDAT);
  assert.equal(rows.length, 1201 * 630);
  for (let row = 0; row < 630; row++) assert.equal(rows[row * 1201], 0);
  assert.ok(rows.every((value, index) => index % 1201 === 0 || value < colors));
  assert.ok(png.length < 40 * 1024, `card is ${png.length} bytes`);
});

test('every page card shows its label, title, and description without truncation', () => {
  for (const id of ['home'].concat(Object.keys(PAGES))) {
    const spec = pageCard(id, CARD_STATS);
    const card = layout(spec);
    assert.equal(card.header.left, spec.label.toUpperCase(), id);
    assert.equal(card.header.right, spec.meta.toUpperCase(), id);
    assert.equal(card.title.lines.join(' '), spec.title.toUpperCase(), id);
    if (spec.kind === 'home') {
      assert.equal(card.body.join(' '), spec.description);
      assert.equal(card.stats, spec.stats.join(' · ').toUpperCase());
    } else {
      assert.equal(card.description, spec.description, id);
    }
  }
});

test('worst-case card text stays inside the frame and the title keeps three lines', () => {
  const long = 'Distributed Reinforcement Learning from Human Feedback for Multi-Agent Retrieval-Augmented Generation Systems at Planetary Scale';
  const cases = [
    lessonCard({ ...CARD_LESSON, title: long, description: `${long}: ${long}. ${long}.` }),
    lessonCard({ ...CARD_LESSON, title: 'Supercalifragilisticexpialidocious'.repeat(4) }, 'pt-BR'),
    lessonCard({ ...CARD_LESSON, context: { ...CARD_LESSON.context, phaseName: long, languages: 'Python, TypeScript, Rust, Julia, Go' } }),
    lessonCard({ ...CARD_LESSON, path: `phases/03-${'very-long-phase-name-'.repeat(4)}core/01-${'deep-'.repeat(12)}lesson`, title: 'पर्सेप्ट्रोन 感知机 🤖 Perceptron', description: 'परसेप्ट्रॉन 神经网络 🚀 basics' }),
    lessonCard({ ...CARD_LESSON, title: 'Attention with π and θ → ∞', description: '' }),
    trackCard({ id: 'x', title: '', description: '', lessons: [] }),
    pageCard('home', { lessons: 9999999, phases: 99999, skills: 9999999, prompts: 9999999 }),
  ];
  for (const spec of cases) {
    const card = layout(spec);
    assert.ok(card.title.lines.length <= (spec.kind === 'home' ? 2 : 3), JSON.stringify(card.title.lines));
    const pixels = renderPixels(spec);
    const background = spec.kind === 'home' ? [250, 250, 245] : [53, 83, 255];
    let stray = null;
    for (let at = 0; at < pixels.length && !stray; at += 3) {
      const x = (at / 3) % 1200;
      const y = Math.floor(at / 3600);
      const inside = x >= 24 && x < 1176 && y >= 24 && y < 606;
      if (!inside && (pixels[at] !== background[0] || pixels[at + 1] !== background[1] || pixels[at + 2] !== background[2])) stray = `${x},${y}`;
    }
    assert.equal(stray, null, `${spec.title} paints outside the frame`);
  }
  assert.equal(layout(cases[4]).title.lines.join(' '), 'ATTENTION WITH PI AND THETA → INFINITY');
  assert.equal(layout(cases[3]).description, 'basics');
  assert.match(layout(cases[2]).header.left, /^LESSON 03\.01 · DISTRIBUTED .*…$/);
  assert.match(layout(cases[1]).header.right, /^TRANSLATION · PT-BR$/);
});

test('every page links a crawlable favicon that matches the generator', () => {
  const root = path.resolve(__dirname, '..');
  const favicons = require('../scripts/build-favicons.js');
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-favicons-'));
  try {
    favicons.build(site);
    for (const name of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png']) {
      assert.ok(fs.readFileSync(path.join(__dirname, name)).equals(fs.readFileSync(path.join(site, name))), `${name} is out of date; run node scripts/build-favicons.js`);
    }
  } finally {
    fs.rmSync(site, { recursive: true, force: true });
  }
  const icon = fs.readFileSync(path.join(__dirname, 'favicon.ico'));
  assert.equal(icon.readUInt16LE(2), 1);
  const sizes = Array.from({ length: icon.readUInt16LE(4) }, (_, index) => icon.readUInt8(6 + index * 16));
  assert.deepEqual(sizes, [16, 32, 48]);
  assert.equal(fs.readFileSync(path.join(__dirname, 'apple-touch-icon.png')).readUInt32BE(16), 180);
  const sources = fs.readdirSync(__dirname).filter(name => name.endsWith('.html')).map(name => path.join(__dirname, name))
    .concat(['build-hubs.js', 'build-manuals.js'].map(name => path.join(__dirname, name)));
  for (const filename of sources) {
    const source = fs.readFileSync(filename, 'utf8');
    assert.match(source, /<link rel="icon" href="\/favicon\.ico" sizes="48x48">/, `${path.relative(root, filename)} must link /favicon.ico`);
    assert.match(source, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/, `${path.relative(root, filename)} must link the touch icon`);
    assert.doesNotMatch(source, /rel="icon" href="data:/, `${path.relative(root, filename)} must not inline its favicon`);
  }
});

test('lesson run commands compile Rust as edition 2021, run Go with go run, and never offer a command for a folder', () => {
  const html = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const match = html.match(/function repoRootCommand\(filename, path\) \{[\s\S]*?\n      \}\n/);
  assert.ok(match);
  const context = {};
  vm.runInNewContext(match[0] + 'this.repoRootCommand = repoRootCommand;', context);
  const rs = 'phases/13-tools-and-protocols/32-program-anatomy-elf-from-scratch/code/main.rs';
  assert.equal(context.repoRootCommand('main.rs', rs), 'rustc --edition 2021 ' + rs + ' -o /tmp/aiefs-lesson-main && /tmp/aiefs-lesson-main');
  const go = 'phases/13-tools-and-protocols/07-building-an-mcp-server/code/main.go';
  assert.equal(context.repoRootCommand('main.go', go), 'go run ' + go);
  assert.match(html, /if \(file\.type === 'dir'\) \{[\s\S]*?Browse folder[\s\S]*?return;/);
});
