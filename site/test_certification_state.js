#!/usr/bin/env node

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const PROGRESS_SOURCE = fs.readFileSync(path.join(__dirname, 'certification-progress.js'), 'utf8');
const PAGE_SOURCE = fs.readFileSync(path.join(__dirname, 'certifications.js'), 'utf8');
const MINUTE = 60000;
const START = Date.UTC(2026, 10, 6, 12, 0, 0);

function sharedStorage() {
  const data = new Map();
  const storage = {
    data,
    failWrites: false,
    failReads: false,
    get length() {
      if (storage.failReads) throw new Error('blocked');
      return data.size;
    },
    key(index) {
      if (storage.failReads) throw new Error('blocked');
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(key) {
      if (storage.failReads) throw new Error('blocked');
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      if (storage.failWrites) throw new Error('QuotaExceededError');
      data.set(key, String(value));
    },
    removeItem(key) {
      if (storage.failWrites) throw new Error('blocked');
      data.delete(key);
    },
  };
  return storage;
}

function makeClock(start) {
  const clock = { time: start };
  class FakeDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [clock.time]));
    }
    static now() {
      return clock.time;
    }
  }
  clock.Date = FakeDate;
  return clock;
}

function fakeElement(id) {
  const listeners = {};
  return {
    id,
    innerHTML: '',
    textContent: '',
    hidden: false,
    listeners,
    classList: { add() {}, remove() {}, toggle() {} },
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    focus() {},
    dispatch(type, event) { (listeners[type] || []).forEach(fn => fn(event)); },
  };
}

function loadTab({ storage, clock, page, search, certifications, elements = new Map() }) {
  const windowListeners = {};
  const intervals = new Map();
  let intervalId = 0;
  const historyUrls = [];
  const document = {
    readyState: 'complete',
    title: '',
    documentElement: fakeElement('html'),
    body: { getAttribute: name => (name === 'data-cert-page' ? page : null) },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, fakeElement(id));
      return elements.get(id);
    },
    querySelector() { return null; },
    createElement() {
      let text = '';
      return {
        set textContent(value) { text = String(value); },
        get innerHTML() { return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
      };
    },
    addEventListener() {},
  };
  const location = { search, pathname: '/assessment.html', hash: '' };
  const context = {
    document,
    localStorage: storage,
    location,
    Date: clock.Date,
    URLSearchParams,
    URL,
    AIFSLessonUrl: lessonPath => '/lesson?path=' + encodeURIComponent(lessonPath),
    CERTIFICATIONS: certifications,
    console,
    setInterval(fn) { intervalId += 1; intervals.set(intervalId, fn); return intervalId; },
    clearInterval(id) { intervals.delete(id); },
    scrollTo() {},
    matchMedia: () => ({ matches: false }),
    history: {
      replaceState(_state, _title, url) {
        historyUrls.push(url);
        location.search = url.slice(url.indexOf('?'));
      },
    },
    addEventListener(type, fn) { (windowListeners[type] = windowListeners[type] || []).push(fn); },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(PROGRESS_SOURCE, context);
  if (page) vm.runInContext(PAGE_SOURCE, context);
  return {
    context,
    api: context.AIFSCertProgress,
    el: id => document.getElementById(id),
    historyUrls,
    tick() { Array.from(intervals.values()).forEach(fn => fn()); },
    activeTimers: () => intervals.size,
    storageEvent(key) { (windowListeners.storage || []).forEach(fn => fn({ key })); },
    answer(questionId, value) {
      const form = document.getElementById('assessmentForm');
      form.dispatch('change', {
        target: {
          value: String(value),
          checked: true,
          matches: selector => selector === 'input[data-question]',
          getAttribute: name => (name === 'data-question' ? questionId : null),
        },
      });
    },
    submit() {
      document.getElementById('assessmentForm').dispatch('submit', { preventDefault() {} });
    },
  };
}

function certificationData(timeLimitMinutes) {
  const assessment = {
    id: 'mock-a',
    title: 'Mock A',
    version: 1,
    timeLimitMinutes,
    questions: [
      { id: 'q1', domain: 'd1', prompt: 'One?', options: ['a', 'b'], correct: 0 },
      { id: 'q2', domain: 'd1', prompt: 'Two?', options: ['a', 'b'], correct: 1 },
    ],
  };
  return {
    programs: [{ id: 'p', name: 'Program' }],
    tracks: [{ id: 't1', programId: 'p', lessons: [], domains: [], assessments: [{ id: 'mock-a', title: 'Mock A' }] }],
    lessonsByPath: {},
    assessmentsById: { 'mock-a': assessment },
  };
}

test('the directory keeps lesson search and shared foundations without loading practice content', () => {
  const { certificationCatalog, parseCertifications } = require('./build');
  const source = parseCertifications();
  const catalog = certificationCatalog(source);
  assert.equal(catalog.assessmentsById, undefined);
  assert.deepEqual(Object.keys(catalog.lessonsByPath), Object.keys(source.lessonsByPath));
  for (const [path, lesson] of Object.entries(catalog.lessonsByPath)) {
    assert.equal(lesson.path, path);
    for (const key of ['name', 'programId', 'summary', 'keywords', 'type', 'languages']) {
      assert.deepEqual(lesson[key], source.lessonsByPath[path][key]);
    }
    assert.equal(lesson.markdown, undefined);
    assert.equal(lesson.quiz, undefined);
    assert.equal(lesson.files, undefined);
  }
  const tab = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications: catalog });
  const home = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const keys = Array.from(home.matchAll(/certifications(?:\.html)?\?program=(\w+)/g), match => match[1]);
  assert.deepEqual(keys.sort(), ['aws', 'claude', 'google', 'mcpa']);
  for (const key of keys) {
    assert.ok(tab.el('certTrackIndex').innerHTML.includes('data-program="' + key + '"'), key);
    assert.ok(fs.existsSync(path.join(__dirname, 'logos', 'certifications', key + '.png')), key);
  }
  for (const track of source.tracks) {
    assert.ok(tab.el('certProgramSections').innerHTML.includes('href="certification?id=' + track.id + '"'));
  }
  assert.match(tab.el('certProgramSections').innerHTML, /<h3>Shared foundations<\/h3><ol><li><a href="lesson\?path=/);
});

test('visible tutor labels start each accessible name in the directory, fallback and track', () => {
  const certifications = certificationData(5);
  certifications.programs[0].learnerGuidePath = 'certifications/demo/GETTING_STARTED.md';
  certifications.programs[0].tutorSkillPath = 'skills/demo/SKILL.md';
  const options = { storage: sharedStorage(), clock: makeClock(START), certifications };
  const catalog = loadTab({ ...options, page: 'catalog' });
  const track = loadTab({ ...options, page: 'track', search: '?id=t1' });
  for (const html of [
    fs.readFileSync(path.join(__dirname, 'certifications.html'), 'utf8'),
    catalog.el('certProgramSections').innerHTML,
    track.el('trackHero').innerHTML,
  ]) {
    const links = Array.from(html.matchAll(/aria-label="([^"]+)">([^<]*tutor[^<]*)<\/a>/gi));
    assert.ok(links.length);
    for (const [, name, text] of links) {
      assert.ok(name.startsWith(text.replace(/ ↗$/, '')), name);
      assert.match(name, /opens in a new tab/);
    }
  }
});

test('directory filters restore from the URL, combine, and clear without losing other parameters', () => {
  const certifications = certificationData(5);
  const index = fakeElement('certTrackIndex');
  const mount = fakeElement('certProgramSections');
  const button = fakeElement('program');
  button.dataset = { program: 'p' };
  const row = { dataset: { search: 'ai practitioner aif c01' } };
  const section = { dataset: button.dataset, querySelectorAll: () => [row] };
  index.querySelectorAll = () => [button];
  mount.querySelectorAll = () => [section];
  const tab = loadTab({
    storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications,
    elements: new Map([[index.id, index], [mount.id, mount]]),
    search: '?src=home&program=p&q=AIF-C01',
  });
  const input = tab.el('certTrackSearch');
  assert.equal(input.value, 'AIF-C01');
  assert.equal(row.hidden, false);
  input.value = 'architect';
  input.dispatch('input');
  assert.equal(section.hidden, true);
  assert.equal(tab.el('certNoResults').hidden, false);
  assert.match(tab.historyUrls.at(-1), /src=home&program=p&q=architect/);
  button.dispatch('click');
  assert.match(tab.historyUrls.at(-1), /src=home&q=architect/);
  tab.el('certReset').dispatch('click');
  assert.equal(input.value, '');
  assert.equal(section.hidden, false);
  assert.equal(tab.el('certNoResults').hidden, true);
  assert.equal(tab.el('certReset').hidden, true);
  assert.match(tab.historyUrls.at(-1), /\?src=home$/);
});

test('the catalog shows planned programs without counting them as available tracks', () => {
  const certifications = certificationData(5);
  certifications.programs.push({
    id: 'preview',
    name: 'Preview Program',
    status: 'planned',
    summary: 'Two tracks are planned.',
    learnerGuidePath: 'certifications/preview/GETTING_STARTED.md',
    disclaimer: 'Not affiliated with the provider.',
  });
  const tab = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = tab.el('certProgramSections').innerHTML;
  const preview = html.split('id="certProgram-preview"')[1];
  assert.match(preview, /Two tracks are planned\./);
  assert.match(preview, /Read the onboarding guide/);
  assert.doesNotMatch(preview, /cert-track-grid|certification\?id=/);
  assert.match(tab.el('certProgramMeta').innerHTML, /Program available now/);
  assert.doesNotMatch(tab.el('certProgramMeta').innerHTML, /Preview/);
  assert.match(tab.el('certProgramNotice').innerHTML, /Not affiliated with the provider\./);
});

test('the Google catalog preview shows the official exam guides when planned', () => {
  const certifications = certificationData(5);
  const google = require('../certifications/google/program.json');
  certifications.programs.push({ ...google, status: 'planned', tracks: [], learnerGuidePath: 'certifications/google/GETTING_STARTED.md' });
  const tab = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = tab.el('certProgramSections').innerHTML;
  const preview = html.split('id="certProgram-google-certifications"')[1].split('</section>')[0];
  assert.match(preview, /class="cert-source-links"/);
  assert.match(preview, /href="https:\/\/services\.google\.com\/fh\/files\/misc\/professional_agentic_architect_exam_guide_english\.pdf"[^>]*>Professional Agentic Architect exam guide/);
  assert.match(preview, /href="https:\/\/services\.google\.com\/fh\/files\/misc\/generative_ai_leader_exam_guide_english\.pdf"[^>]*>Generative AI Leader exam guide/);
  assert.match(preview, /href="https:\/\/services\.google\.com\/fh\/files\/misc\/professional_cloud_architect_exam_guide_english\.pdf"[^>]*>Professional Cloud Architect standard exam guide/);
  assert.match(preview, /href="https:\/\/services\.google\.com\/fh\/files\/misc\/associate_cloud_engineer_exam_guide_english\.pdf"[^>]*>Associate Cloud Engineer exam guide/);
});

test('the ACE card and hero show the exam range rather than the mock length', () => {
  const { parseCertifications } = require('./build');
  const published = parseCertifications();
  const ace = published.tracks.find(track => track.id === 'google-ace');
  const certifications = {
    ...published,
    tracks: [ace],
    programs: published.programs.filter(program => program.id === ace.programId),
  };
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  assert.match(catalog.el('certProgramSections').innerHTML, /<strong>50–60<\/strong><span class="cert-fact-label">Questions<\/span>/);
  const hero = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'track', search: '?id=google-ace', certifications });
  assert.match(hero.el('trackHero').innerHTML, /Questions: 50–60/);
  assert.equal(published.assessmentsById['google-ace-mock-01'].questions.length, 50);
});

test('published AWS catalog keeps all shared foundations alongside DevOps', () => {
  const { parseCertifications, renderCertificationDiscovery, buildSeoManifests, parseReadme, parseRoadmap } = require('./build');
  const root = path.resolve(__dirname, '..');
  const roadmap = parseRoadmap(fs.readFileSync(path.join(root, 'ROADMAP.md'), 'utf8'));
  const phases = parseReadme(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), roadmap);
  const certifications = parseCertifications();
  const aws = certifications.programs.find(program => program.id === 'aws-certifications');
  const { certificationManifest } = buildSeoManifests(phases, certifications);
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  for (const html of [
    renderCertificationDiscovery(certifications, certificationManifest),
    fs.readFileSync(path.join(__dirname, 'certifications.html'), 'utf8'),
    catalog.el('certProgramSections').innerHTML,
  ]) {
    const section = html.split('id="certProgram-aws-certifications"')[1].split('</section>')[0];
    assert.match(section, /href="certification\?id=aws-dop-c02"/);
    const list = section.match(/<h3>Shared foundations<\/h3><ol>(.*?)<\/ol>/);
    assert.ok(list);
    assert.equal(aws.sharedLessons.length, 10);
    assert.deepEqual(Array.from(list[1].matchAll(/href="lesson\?path=([^"]+)"/g), match => decodeURIComponent(match[1])), aws.sharedLessons);
    const google = html.split('id="certProgram-google-certifications"')[1].split('</section>')[0];
    assert.doesNotMatch(google, /<h3>Shared foundations<\/h3>/);
  }
});

test('the Google catalog section renders both published tracks', () => {
  const certifications = certificationData(5);
  const google = require('../certifications/google/program.json');
  const gailTrack = require('../certifications/google/tracks/gai-l.json');
  const paaTrack = require('../certifications/google/tracks/google-paa.json');
  certifications.programs.push({ ...google, learnerGuidePath: 'certifications/google/GETTING_STARTED.md' });
  certifications.tracks.push({ ...gailTrack, programId: google.id });
  certifications.tracks.push({ ...paaTrack, programId: google.id });
  const tab = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = tab.el('certProgramSections').innerHTML;
  const section = html.split('id="certProgram-google-certifications"')[1].split('</section>')[0];
  assert.match(section, /Generative AI Leader/);
  assert.match(section, /certification\?id=google-gai-l/);
  assert.match(section, /Professional Agentic Architect/);
  assert.match(section, /certification\?id=google-paa/);
});

test('PMLE shows the official question range separately from the weighted mock', () => {
  const { parseCertifications } = require('./build');
  const certifications = parseCertifications();
  const tab = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'track', search: '?id=google-pmle', certifications });
  assert.match(tab.el('trackHero').innerHTML, /Questions: 50–60/);
  const mock = certifications.assessmentsById['google-pmle-mock-01'];
  const domainCounts = certifications.tracks.find(track => track.id === 'google-pmle').domains.map(domain =>
    mock.questions.filter(question => question.domain === domain.id).length
  );
  assert.deepEqual(domainCounts, [7, 9, 11, 11, 10, 7]);
  assert.equal(certifications.assessmentsById['google-pmle-diagnostic'].questions.length, 12);
});

test('PMLE banks balance single-select positions without repeating a fixed cycle', () => {
  const { parseCertifications } = require('./build');
  const published = parseCertifications();
  const track = published.tracks.find(entry => entry.id === 'google-pmle');
  const banks = [
    ...track.assessments.map(entry => published.assessmentsById[entry.id]),
    ...track.lessons.map(entry => published.lessonsByPath[entry.path].quiz),
  ];
  for (const bank of banks) {
    const positions = bank.questions
      .flatMap(question => Array.isArray(question.correct) ? (question.correct.length === 1 ? question.correct : []) : [question.correct]);
    const counts = [0, 0, 0, 0];
    positions.forEach(position => counts[position]++);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
    assert.ok(positions.slice(4).some((position, index) => position !== positions[index]), bank.id || bank.lesson);
  }
});

test('the PDE card and hero distinguish the official exam range from the 50-item mock', () => {
  const certifications = require('./build').parseCertifications();
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = catalog.el('certProgramSections').innerHTML;
  assert.match(html, /<strong>40–50<\/strong><span class="cert-fact-label">Questions<\/span>/);
  const hero = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'track', search: '?id=google-pde', certifications });
  assert.match(hero.el('trackHero').innerHTML, /Questions: 40–50/);
  assert.deepEqual(certifications.tracks.find(track => track.id === 'google-pde').exam.languages, ['English', 'Japanese']);
});

test('the AWS scaffold exposes the shared foundation and planned-program onboarding', () => {
  const { parseCertifications, renderCertificationDiscovery } = require('./build');
  const published = parseCertifications();
  const aws = published.programs.find(program => program.id === 'aws-certifications');
  const certifications = {
    ...published,
    programs: [{ ...aws, status: 'planned', plannedLessons: aws.sharedLessons, sharedLessons: undefined }],
    tracks: [],
  };
  const foundation = Object.values(published.lessonsByPath)
    .filter(lesson => lesson.programId === aws.id && /^0[0-9]-/.test(lesson.slug));
  assert.equal(foundation.length, 10);
  assert.ok(foundation.every(lesson => lesson.quiz.questions.length === 6));
  const html = renderCertificationDiscovery(certifications, {});
  assert.match(html, /certProgram-aws-certifications/);
  assert.match(html, /certifications\/aws\/GETTING_STARTED\.md/);
  assert.match(html, /skills\/aws-certification\/SKILL\.md/);
  assert.match(html, /docs\.aws\.amazon\.com\/aws-certification/);
  for (const lesson of foundation) {
    assert.ok(html.includes('lesson?path=' + encodeURIComponent(lesson.path)), lesson.path);
  }
  assert.doesNotMatch(html, /cert-track-grid/);
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications: {
    ...certifications,
    programs: [...certifications.programs, ...published.programs.filter(program => program.id !== aws.id)],
    tracks: published.tracks.filter(track => track.programId !== aws.id),
  } });
  assert.match(catalog.el('certProgramSections').innerHTML, /lesson\?path=certifications%2Faws%2Flessons%2F00-exam-guides-and-versions/);
});

test('the published AWS catalog keeps all shared foundations separate from SAA', () => {
  const { parseCertifications } = require('./build');
  const certifications = parseCertifications();
  const aws = certifications.programs.find(program => program.id === 'aws-certifications');
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = catalog.el('certProgramSections').innerHTML;
  const foundations = html.split('<h3>Shared foundations</h3>')[1].split('</ol>')[0];
  assert.equal(aws.status, 'published');
  assert.equal(aws.sharedLessons.length, 10);
  for (const lessonPath of aws.sharedLessons) {
    assert.ok(foundations.includes('href="lesson?path=' + encodeURIComponent(lessonPath) + '"'), lessonPath);
  }
  assert.match(html, /href="certification\?id=aws-saa-c03"/);
});

test('the published AWS catalog keeps all shared foundations separate from SCS', () => {
  const { parseCertifications } = require('./build');
  const certifications = parseCertifications();
  const aws = certifications.programs.find(program => program.id === 'aws-certifications');
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = catalog.el('certProgramSections').innerHTML;
  const foundations = html.split('<h3>Shared foundations</h3>')[1].split('</ol>')[0];
  assert.equal(aws.status, 'published');
  assert.equal(aws.sharedLessons.length, 10);
  for (const lessonPath of aws.sharedLessons) {
    assert.ok(foundations.includes('href="lesson?path=' + encodeURIComponent(lessonPath) + '"'), lessonPath);
  }
  assert.match(html, /href="certification\?id=aws-scs-c03"/);
});

test('the lesson reader follows the shared foundation order without an exam track', () => {
  const { parseCertifications } = require('./build');
  const published = parseCertifications();
  const program = published.programs.find(entry => entry.id === 'aws-certifications');
  const [lastSaaFoundation, firstSkipped] = program.sharedLessons.slice(5);
  const source = fs.readFileSync(path.join(__dirname, 'lesson.html'), 'utf8');
  const context = vm.createContext({
    CERTIFICATIONS: published,
    lessonPath: lastSaaFoundation,
    flatLessons: [],
    currentLessonIndex: -1,
    originatingTrackId: '',
    requestedTrackId: '',
    requestedLearningPathId: '',
    findLearningPath: () => null,
    syncCertificationQuizProgressVersion() {},
    document: { documentElement: {}, getElementById: () => null },
    window: { AIFSLessonUrl: (lessonPath, query) => 'lesson?path=' + encodeURIComponent(lessonPath) + (query ? '&track=' + query.track : '') },
    escapeHtml: value => value,
  });
  for (const name of ['certificationData', 'certificationRefPath', 'certificationTrackContains', 'findCertificationTrack', 'initializeLessonData', 'addBottomNav']) {
    const start = source.indexOf('      function ' + name + '(');
    assert.notEqual(start, -1, name);
    const end = source.indexOf('\n      }', start);
    vm.runInContext(source.slice(start, end + '\n      }'.length), context);
  }
  context.initializeLessonData();
  assert.equal(context.certificationMode, false);
  assert.equal(context.currentLessonIndex, 5);
  assert.deepEqual(Array.from(context.flatLessons, lesson => lesson.path), program.sharedLessons);
  const nav = context.addBottomNav('');
  assert.ok(nav.includes('class="lesson-nav-btn prev" href="lesson?path=' + encodeURIComponent(program.sharedLessons[4]) + '"'));
  assert.ok(nav.includes('class="lesson-nav-btn next" href="lesson?path=' + encodeURIComponent(firstSkipped) + '"'));

  context.flatLessons = [];
  context.requestedTrackId = 'aws-saa-c03';
  context.initializeLessonData();
  assert.equal(context.certificationMode, true);
  assert.equal(context.certificationFoundation, null);
  assert.ok(context.addBottomNav('').includes('class="lesson-nav-btn next" href="lesson?path=' + encodeURIComponent(program.sharedLessons[9]) + '&track=aws-saa-c03"'));

  context.flatLessons = [];
  context.lessonPath = program.sharedLessons[6];
  context.requestedTrackId = 'aws-scs-c03';
  context.initializeLessonData();
  assert.equal(context.certificationMode, true);
  assert.equal(context.certificationFoundation, null);
  assert.ok(context.addBottomNav('').includes('class="lesson-nav-btn next" href="lesson?path=' + encodeURIComponent(program.sharedLessons[9]) + '&track=aws-scs-c03"'));

  const [first, second, third] = program.sharedLessons;
  context.flatLessons = [];
  context.lessonPath = second;
  context.requestedTrackId = 'aws-aip';
  context.initializeLessonData();
  assert.equal(context.certificationMode, true);
  assert.equal(context.certificationFoundation, null);
  assert.equal(context.certificationTrack.id, 'aws-aip');
  assert.ok(context.addBottomNav('').includes('href="lesson?path=' + encodeURIComponent(third) + '&track=aws-aip"'));

  context.CERTIFICATIONS = {
    programs: [{ ...program, status: 'planned', plannedLessons: program.sharedLessons, sharedLessons: undefined }],
    tracks: [],
    lessonsByPath: published.lessonsByPath,
  };
  context.lessonPath = second;
  context.flatLessons = [];
  context.requestedTrackId = '';
  context.initializeLessonData();
  assert.equal(context.certificationMode, false);
  assert.equal(context.currentLessonIndex, 1);
  const plannedNav = context.addBottomNav('');
  assert.ok(plannedNav.includes('class="lesson-nav-btn prev" href="lesson?path=' + encodeURIComponent(first) + '"'));
  assert.ok(plannedNav.includes('class="lesson-nav-btn next" href="lesson?path=' + encodeURIComponent(third) + '"'));
  const finalFoundation = program.sharedLessons.at(-1);
  Object.assign(context, { CERTIFICATIONS: published, lessonPath: finalFoundation, flatLessons: [], currentLessonIndex: -1 });
  context.initializeLessonData();
  assert.equal(context.certificationMode, false);
  assert.equal(context.certificationFoundation.id, program.id);
  assert.doesNotMatch(context.addBottomNav(''), /lesson-nav-btn next/);

  for (const trackId of ['aws-sap-c03', 'aws-mla-c02']) {
    const track = published.tracks.find(track => track.id === trackId);
    Object.assign(context, { requestedTrackId: track.id, flatLessons: [], currentLessonIndex: -1 });
    context.initializeLessonData();
    assert.equal(context.certificationMode, true);
    assert.ok(context.addBottomNav('').includes(encodeURIComponent(track.lessons[program.sharedLessons.length].path) + '&track=' + track.id));
  }
});

test('the AWS shared foundation artifact templates render as clickable links', () => {
  const { parseCertifications } = require('./build');
  const { parseMd } = require('./lesson-markdown');
  const { programs, lessonsByPath } = parseCertifications();
  const aws = programs.find(program => program.id === 'aws-certifications');
  for (const lessonPath of aws.sharedLessons) {
    const lesson = lessonsByPath[lessonPath];
    const html = parseMd(lesson.markdown);
    const match = html.match(/<a href="https:\/\/github\.com\/rohitg00\/ai-engineering-from-scratch\/blob\/main\/([^"]+)"[^>]*>[^<]+ template<\/a>/);
    assert.ok(match, lessonPath);
    assert.ok(match[1].startsWith(lessonPath + '/outputs/'), match[1]);
    assert.ok(fs.existsSync(path.join(__dirname, '..', match[1])), match[1]);
  }
  const orientation = lessonsByPath['certifications/aws/lessons/00-exam-guides-and-versions'];
  assert.match(parseMd(orientation.markdown), /<a href="https:\/\/github\.com\/rohitg00\/ai-engineering-from-scratch\/blob\/main\/certifications\/aws\/research\/source-verification-ledger\.md"[^>]*>verification ledger<\/a>/);
});

test('publishing the AWS track keeps its shared foundations visible', () => {
  const { parseCertifications, renderCertificationDiscovery } = require('./build');
  const published = parseCertifications();
  const track = published.tracks.find(track => track.id === 'aws-aif-c01');
  const aws = published.programs.find(program => program.id === track.programId);
  assert.notEqual(aws.status, 'planned');
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications: published });
  const certificationManifest = { tracks: Object.fromEntries(published.tracks.map(track => [
    track.id, { title: track.credential, description: track.summary, lessons: [] },
  ])) };
  for (const html of [catalog.el('certProgramSections').innerHTML, renderCertificationDiscovery(published, certificationManifest)]) {
    const section = html.split('id="certProgram-aws-certifications"')[1].split('</section>')[0];
    assert.match(section, /certification\?id=aws-aif-c01/);
    assert.match(section, /certification\?id=aws-aip"/);
    assert.match(section, /certification\?id=aws-scs-c03"/);
    for (const lesson of Object.values(published.lessonsByPath).filter(lesson => lesson.programId === aws.id && /^0[0-9]-/.test(lesson.slug))) {
      assert.ok(section.includes('lesson?path=' + encodeURIComponent(lesson.path)), lesson.path);
    }
    const googleSection = html.split('id="certProgram-google-certifications"')[1].split('</section>')[0];
    assert.doesNotMatch(googleSection, /Shared foundations/);
  }
});

test('the AWS AI Business Strategist route publishes beta preparation alongside shared foundations', () => {
  const { parseCertifications } = require('./build');
  const published = parseCertifications();
  const track = published.tracks.find(item => item.id === 'aws-aib-c01');
  assert.ok(track);
  const programs = published.programs.filter(program => program.id === track.programId);
  const certifications = { ...published, tracks: [track], programs };
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  const html = catalog.el('certProgramSections').innerHTML;
  assert.match(html, /AI Business Strategist/);
  assert.match(html, /certification\?id=aws-aib-c01/);
  assert.match(html, /lesson\?path=certifications%2Faws%2Flessons%2F00-exam-guides-and-versions/);
  assert.deepEqual(track.lessons.map(lesson => lesson.path.split('/').pop().slice(0, 2)),
    ['80', '81', '82', '83', '84', '85', '86', '87', '88', '89']);
  const mock = published.assessmentsById['aws-aib-c01-mock-01'];
  assert.equal(mock.timeLimitMinutes, 170);
  assert.equal(mock.questions.length, 85);
  const multipleResponse = mock.questions.filter(question => question.type === 'multiple');
  assert.equal(multipleResponse.length, 5);
  assert.ok(multipleResponse.every(question => question.options.length >= 5));
  assert.equal(published.assessmentsById['aws-aib-c01-diagnostic'].questions.length, 13);
});

test('AIB-C01 answer keys are balanced without repeating a position cycle', () => {
  const { parseCertifications } = require('./build');
  const { assessmentsById, lessonsByPath, tracks } = parseCertifications();
  const track = tracks.find(item => item.id === 'aws-aib-c01');
  const banks = [
    ...track.assessments.map(({ id }) => assessmentsById[id]),
    ...track.lessons.map(({ path }) => lessonsByPath[path].quiz),
  ];
  for (const bank of banks) {
    const positions = bank.questions
      .map(({ correct }) => Array.isArray(correct) ? (correct.length === 1 ? correct[0] : null) : correct)
      .filter(position => position !== null);
    const counts = [0, 1, 2, 3].map(position => positions.filter(answer => answer === position).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, bank.id || bank.lesson);
    assert.ok(positions.slice(4).some((position, index) => position !== positions[index]), bank.id || bank.lesson);
  }
});

test('AIB-C01 practice inputs and capstone template are clickable in the lesson reader', () => {
  const { parseCertifications } = require('./build');
  const { parseMd } = require('./lesson-markdown');
  const { lessonsByPath, tracks } = parseCertifications();
  const track = tracks.find(item => item.id === 'aws-aib-c01');
  const baseUrl = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/';
  for (const { path: lessonPath } of track.lessons) {
    const html = parseMd(lessonsByPath[lessonPath].markdown);
    assert.ok(html.includes('<a href="' + baseUrl + lessonPath + '/outputs/scenario.json"'), lessonPath);
    if (lessonPath.endsWith('89-ai-strategy-capstone')) {
      assert.ok(html.includes('<a href="' + baseUrl + lessonPath + '/outputs/decision-memo.md"'));
    }
  }
});

test('the AWS DEA-C01 decision records render as clickable links with unique destinations', () => {
  const { parseCertifications } = require('./build');
  const { parseMd } = require('./lesson-markdown');
  const { tracks, lessonsByPath } = parseCertifications();
  const track = tracks.find(item => item.id === 'aws-dea-c01');
  for (const { path: lessonPath } of track.lessons) {
    const artifact = lessonPath + '/outputs/decision-record.md';
    const destination = 'learning-artifacts/aws/' + path.basename(lessonPath) + '-decision-record.md';
    const html = parseMd(lessonsByPath[lessonPath].markdown);
    assert.ok(html.includes('href="https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/' + artifact + '"'), lessonPath);
    assert.ok(html.includes(destination), lessonPath);
    assert.ok(fs.existsSync(path.join(__dirname, '..', artifact)), artifact);
  }
});

test('the published AWS DEA-C01 route links the three-digit lessons and timed practice', () => {
  const { parseCertifications } = require('./build');
  const certifications = parseCertifications();
  const track = certifications.tracks.find(item => item.id === 'aws-dea-c01');
  const first = track.lessons[0].path;
  const last = track.lessons.at(-1);
  assert.match(first, /\/175-/);
  assert.match(last.path, /\/199-/);
  assert.equal(last.role, 'capstone');
  assert.equal(track.lessons.length, 16);
  assert.deepEqual(track.domains.map(domain => domain.weight), [34, 26, 22, 18]);
  const catalog = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'catalog', certifications });
  assert.match(catalog.el('certProgramSections').innerHTML, /certification\?id=aws-dea-c01/);
  assert.match(catalog.el('certProgramSections').innerHTML, /lesson\?path=certifications%2Faws%2Flessons%2F00-exam-guides-and-versions/);
  const page = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'track',
    search: '?id=aws-dea-c01', certifications });
  assert.ok(page.el('trackHero').innerHTML.includes(encodeURIComponent(first)));
  const mock = certifications.assessmentsById['aws-dea-c01-mock-01'];
  assert.equal(mock.timeLimitMinutes, 130);
  assert.equal(mock.questions.length, 65);
  assert.ok(mock.questions.some(question => question.type === 'multiple'));
});

test('AWS DevOps templates render as clickable links', () => {
  const { parseCertifications } = require('./build');
  const { parseMd } = require('./lesson-markdown');
  const { tracks, lessonsByPath } = parseCertifications();
  const devops = tracks.find(track => track.id === 'aws-dop-c02');
  for (const { path: lessonPath } of devops.lessons.filter(lesson => /^2[23]\d-/.test(path.basename(lesson.path)))) {
    const template = lessonPath + '/outputs/decision-record.md';
    const href = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/' + template;
    assert.ok(parseMd(lessonsByPath[lessonPath].markdown).includes('<a href="' + href + '"'), lessonPath);
    assert.ok(fs.existsSync(path.join(__dirname, '..', template)), template);
  }
});

test('DevOps publishes both practice assessments and the weighted English exam blueprint', () => {
  const published = require('./build').parseCertifications();
  const devops = published.tracks.find(track => track.id === 'google-devops');
  const hero = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'track', search: '?id=google-devops', certifications: published });
  assert.match(hero.el('trackHero').innerHTML, /Questions: 50–60/);
  assert.equal(published.assessmentsById['google-devops-diagnostic'].questions.length, 12);
  const mock = published.assessmentsById['google-devops-mock-01'];
  assert.equal(mock.timeLimitMinutes, 120);
  assert.deepEqual(devops.domains.map(domain => mock.questions.filter(question => question.domain === domain.id).length), [9, 15, 9, 11, 6]);
});

test('DevOps assessment answer keys are balanced and not periodic', () => {
  const { assessmentsById } = require('./build').parseCertifications();
  for (const id of ['google-devops-diagnostic', 'google-devops-mock-01']) {
    const key = assessmentsById[id].questions.map(question => question.correct[0]);
    const counts = [0, 1, 2, 3].map(position => key.filter(answer => answer === position).length);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, id);
    for (const period of [1, 2, 3, 4]) {
      assert.ok(key.some((answer, index) => answer !== key[index % period]), id + ': period ' + period);
    }
  }
});

test('DevOps lessons render the review packet and route links as clickable anchors', () => {
  const { parseCertifications } = require('./build');
  const { parseMd } = require('./lesson-markdown');
  const { tracks, lessonsByPath } = parseCertifications();
  const route = tracks.find(track => track.id === 'google-devops').lessons.filter(lesson => lesson.required);
  const capstone = route.at(-1).path;
  const readerHref = lessonPath => 'https://aiengineeringfromscratch.com/lesson?path=' +
    encodeURIComponent(lessonPath) + '&amp;track=google-devops';
  for (const [index, lesson] of route.entries()) {
    const html = parseMd(lessonsByPath[lesson.path].markdown);
    const packet = lesson.path + '/outputs/review.json';
    assert.ok(html.includes('href="https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/' + packet + '"'), packet);
    assert.ok(fs.existsSync(path.join(__dirname, '..', packet)), packet);
    if (index > 0) assert.ok(html.includes('href="' + readerHref(route[index - 1].path) + '"'), lesson.path);
    if (lesson.path !== capstone) assert.ok(html.includes('href="' + readerHref(capstone) + '"'), lesson.path);
  }
});

test('MLA-C02 publishes the beta study route, credential-free labs, and practice format notice', () => {
  const { parseCertifications } = require('./build');
  const certifications = parseCertifications();
  const track = certifications.tracks.find(entry => entry.id === 'aws-mla-c02');
  assert.ok(track);
  assert.equal(track.examCode, 'MLA-C02');
  assert.equal(track.exam.bookingCode, 'ME1-C02');
  assert.deepEqual(track.domains.map(domain => domain.weight), [28, 24, 24, 24]);
  const lessons = track.lessons.map(ref => certifications.lessonsByPath[ref.path]);
  assert.equal(lessons.length, 35);
  assert.deepEqual(lessons.slice(10).map(lesson => Number(lesson.slug.slice(0, 2))),
    Array.from({ length: 25 }, (_, index) => index + 55));
  assert.ok(lessons.slice(10).every(lesson => lesson.quiz.questions.length === 6 && lesson.files.outputs.length));
  assert.deepEqual(track.assessments.map(({ questionCount, timeLimitMinutes }) => [questionCount, timeLimitMinutes]),
    [[24, 48], [85, 170], [85, 170]]);
  for (const assessment of track.assessments) {
    const questions = certifications.assessmentsById[assessment.id].questions;
    assert.ok(questions.some(question => question.type === 'multiple' && question.options.length === 4));
    for (const domain of track.domains) {
      assert.deepEqual(new Set(questions.filter(question => question.domain === domain.id).map(question => question.objective)),
        new Set(domain.objectives));
    }
  }
  const { el } = loadTab({ storage: sharedStorage(), clock: makeClock(START), page: 'track',
    search: '?id=aws-mla-c02', certifications });
  assert.match(el('trackHero').innerHTML, /AEFS multiple-response items have four options/);
  assert.match(el('trackHero').innerHTML, /beta booking code is ME1-C02/);
  assert.match(el('trackHero').innerHTML, /September 2026 Training and Certification blog announced January 14, 2027 for general availability/);
});

function storedAttempts(storage) {
  return Array.from(storage.data.keys()).filter(key => key.includes(':attempt:')).map(key => JSON.parse(storage.data.get(key)));
}

function storedMeta(storage) {
  const raw = storage.data.get('aifs:cert-progress:v2:' + encodeURIComponent('mock-a@1'));
  return raw ? JSON.parse(raw) : null;
}

function validAttempt(overrides = {}) {
  return Object.assign({
    answers: { q1: [0] },
    correct: 1,
    total: 2,
    percent: 50,
    domains: { d1: { correct: 1, total: 2 } },
    startedAt: START,
    submittedAt: START + MINUTE,
    durationMs: MINUTE,
    version: 1,
  }, overrides);
}

test('viewing a timed assessment does not save a draft or start a deadline', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  assert.equal(storedMeta(storage), null);
  assert.equal(tab.activeTimers(), 0);
  assert.match(tab.el('assessmentMount').innerHTML, /<strong id="assessmentTimerValue">30:00<\/strong>/);
});

test('returning after the limit without answering records no attempt', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  clock.time += 45 * MINUTE;
  const back = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  back.tick();
  assert.equal(storedAttempts(storage).length, 0);
  assert.match(back.el('assessmentMount').innerHTML, /assessmentForm/);
});

test('reordered assessment versions do not reuse a previous attempt or draft', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const previous = certificationData(30);
  const old = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications: previous });
  old.answer('q1', 0);
  old.submit();
  const second = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications: previous });
  clock.time += MINUTE;
  second.answer('q1', 0);
  assert.equal(storedAttempts(storage).length, 1);
  assert.deepEqual(storedMeta(storage).draft.answers, { q1: [0] });

  const updated = certificationData(30);
  const assessment = updated.assessmentsById['mock-a'];
  assessment.version = 2;
  assessment.questions[0].options.reverse();
  assessment.questions[0].correct = 1;
  const current = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a&result=latest', certifications: updated });
  assert.match(current.el('assessmentMount').innerHTML, /assessmentForm/);
  assert.doesNotMatch(current.el('assessmentMount').innerHTML, /is-selected|\schecked/);
  assert.equal(current.api.getDraft('mock-a', 2), null);
  assert.equal(current.api.getAttempts('mock-a', 2).length, 0);
});

test('an expired legacy draft with no answers is discarded instead of submitted', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  storage.data.set('aifs:cert-progress:v2:' + encodeURIComponent('mock-a@1'), JSON.stringify({
    schemaVersion: 2,
    draft: { answers: { q1: [] }, startedAt: START, deadlineAt: START + 30 * MINUTE, version: 1 },
    updatedAt: START,
  }));
  clock.time += 45 * MINUTE;
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tab.tick();
  assert.equal(storedAttempts(storage).length, 0);
  assert.equal(storedMeta(storage).draft, null);
  assert.equal(tab.activeTimers(), 0);
});

test('the deadline starts at the first answer and an answered sitting still times out', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  clock.time += 10 * MINUTE;
  tab.answer('q1', 0);
  const draft = storedMeta(storage).draft;
  assert.equal(draft.startedAt, START + 10 * MINUTE);
  assert.equal(draft.deadlineAt, START + 40 * MINUTE);
  assert.equal(tab.activeTimers(), 1);
  clock.time += 31 * MINUTE;
  tab.tick();
  const attempts = storedAttempts(storage);
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].timedOut, true);
  assert.equal(attempts[0].correct, 1);
  assert.match(tab.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
});

test('a second tab cannot resurrect or resubmit a sitting already submitted elsewhere', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(0);
  const tabA = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tabA.answer('q1', 0);
  const tabB = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  clock.time += MINUTE;
  tabA.submit();
  assert.equal(storedAttempts(storage).length, 1);
  assert.equal(storedMeta(storage).draft, null);

  tabB.answer('q2', 1);
  assert.equal(storedMeta(storage).draft, null);
  assert.match(tabB.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
  tabB.submit();
  assert.equal(storedAttempts(storage).length, 1);
});

test('a storage event from another tab switches a stale sitting to the stored result', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  const tabA = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tabA.answer('q1', 0);
  const tabB = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  assert.equal(tabB.activeTimers(), 1);
  clock.time += MINUTE;
  tabA.submit();
  tabB.storageEvent('aifs:cert-progress:v2:' + encodeURIComponent('mock-a@1'));
  assert.match(tabB.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
  assert.equal(tabB.activeTimers(), 0);
  clock.time += 60 * MINUTE;
  tabB.tick();
  assert.equal(storedAttempts(storage).length, 1);
});

test('a failed write does not hide attempts that are still readable', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const tab = loadTab({ storage, clock });
  assert.equal(tab.api.recordAttempt('mock-a', 1, validAttempt()), true);
  storage.failWrites = true;
  tab.api.saveDraft('mock-a', 1, { answers: {}, startedAt: START, deadlineAt: 0, version: 1 });
  assert.equal(tab.api.isPersistent(), false);
  assert.equal(tab.api.getAttempts('mock-a', 1).length, 1);
  assert.equal(tab.api.getBest('mock-a', 1).percent, 50);
  assert.equal(tab.api.getDraft('mock-a', 1).startedAt, START);

  storage.failWrites = false;
  tab.api.saveDraft('mock-a', 1, { answers: { q1: [1] }, startedAt: START + 1, deadlineAt: 0, version: 1 });
  assert.equal(tab.api.isPersistent(), true);
  assert.equal(storedMeta(storage).draft.startedAt, START + 1);
});

test('an attempt that cannot be stored stays visible this session and returns false', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const tab = loadTab({ storage, clock });
  tab.api.recordAttempt('mock-a', 1, validAttempt({ submittedAt: START + 2 * MINUTE, durationMs: 2 * MINUTE }));
  storage.failWrites = true;
  assert.equal(tab.api.recordAttempt('mock-a', 1, validAttempt({ percent: 100, correct: 2, submittedAt: START + 5 * MINUTE, durationMs: 5 * MINUTE })), false);
  const attempts = tab.api.getAttempts('mock-a', 1);
  assert.deepEqual(Array.from(attempts, attempt => attempt.percent), [100, 50]);
  assert.equal(tab.api.getBest('mock-a', 1).percent, 100);
});

test('a failed attempt write shows the result without a resumable latest-result URL', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tab.answer('q1', 0);
  storage.failWrites = true;
  tab.submit();
  assert.match(tab.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
  assert.ok(!tab.historyUrls.some(url => url.includes('result=latest')));
  assert.doesNotMatch(tab.el('assessmentMount').innerHTML, /Revisit latest result/);
  assert.match(tab.el('assessmentMount').innerHTML, /Result not saved/);
});

test('a saved attempt keeps the revisit link and shows no unsaved warning', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tab.answer('q1', 0);
  tab.submit();
  assert.match(tab.el('assessmentMount').innerHTML, /Revisit latest result/);
  assert.doesNotMatch(tab.el('assessmentMount').innerHTML, /Result not saved/);
});

test('track progress refreshes the attempted count when an attempt is recorded', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(0);
  const tab = loadTab({ storage, clock, page: 'track', search: '?id=t1', certifications });
  assert.match(tab.el('trackProgress').innerHTML, /0 of 1 assessment attempted/);
  tab.api.recordAttempt('mock-a', 1, validAttempt());
  assert.match(tab.el('trackProgress').innerHTML, /1 of 1 assessment attempted/);
});

test('legacy v1 attempts are still migrated and read', () => {
  const storage = sharedStorage();
  storage.data.set('aifs:cert-progress:v1', JSON.stringify({
    drafts: {},
    attempts: { 'mock-a@1': [validAttempt()] },
    bests: {},
    updatedAt: START,
  }));
  const tab = loadTab({ storage, clock: makeClock(START) });
  assert.equal(tab.api.getAttempts('mock-a', 1).length, 1);
  assert.equal(tab.api.getBest('mock-a', 1).percent, 50);
});

test('a draft held in memory after a failed write does not overwrite a newer sitting from another tab', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(0);
  const tabA = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  storage.failWrites = true;
  tabA.answer('q1', 0);
  assert.equal(storedMeta(storage), null);
  storage.failWrites = false;
  clock.time += MINUTE;
  const tabB = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tabB.answer('q1', 1);
  assert.equal(storedMeta(storage).draft.startedAt, START + MINUTE);
  tabA.answer('q2', 1);
  assert.equal(storedMeta(storage).draft.startedAt, START + MINUTE);
  assert.deepEqual(storedMeta(storage).draft.answers.q1, [1]);
  tabA.answer('q2', 1);
  assert.deepEqual(storedMeta(storage).draft.answers, { q1: [1], q2: [1] });
});

test('a retake after failed writes does not restore the submitted sitting', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(0);
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tab.answer('q1', 0);
  storage.failWrites = true;
  clock.time += MINUTE;
  tab.submit();
  assert.match(tab.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
  const form = tab.el('assessmentForm');
  Object.keys(form.listeners).forEach(type => { form.listeners[type] = []; });
  tab.el('assessmentRetake').dispatch('click', {});
  assert.doesNotMatch(tab.el('assessmentMount').innerHTML, / checked/);
  clock.time += MINUTE;
  tab.answer('q2', 1);
  assert.doesNotMatch(tab.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
  assert.equal(tab.api.getDraft('mock-a', 1).startedAt, START + 2 * MINUTE);
});

test('legacy v1 history stays visible when migration writes fail', () => {
  const storage = sharedStorage();
  storage.data.set('aifs:cert-progress:v1', JSON.stringify({
    drafts: {},
    attempts: { 'mock-a@1': [validAttempt()] },
    bests: {},
    updatedAt: START,
  }));
  storage.failWrites = true;
  const tab = loadTab({ storage, clock: makeClock(START) });
  assert.equal(tab.api.getAttempts('mock-a', 1).length, 1);
  assert.equal(tab.api.getBest('mock-a', 1).percent, 50);
  storage.failWrites = false;
  assert.equal(tab.api.getAttempts('mock-a', 1).length, 1);
  assert.equal(storedAttempts(storage).length, 1);
  assert.equal(tab.api.getAttempts('mock-a', 1).length, 1);
});

test('an untouched draft from before the upgrade is reset even before its deadline', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  storage.data.set('aifs:cert-progress:v2:' + encodeURIComponent('mock-a@1'), JSON.stringify({
    schemaVersion: 2,
    draft: { answers: {}, startedAt: START, deadlineAt: START + 30 * MINUTE, version: 1 },
    updatedAt: START,
  }));
  clock.time += 20 * MINUTE;
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  assert.equal(storedMeta(storage).draft, null);
  assert.equal(tab.activeTimers(), 0);
  assert.match(tab.el('assessmentMount').innerHTML, /<strong id="assessmentTimerValue">30:00<\/strong>/);
  tab.answer('q1', 0);
  assert.equal(storedMeta(storage).draft.deadlineAt, START + 50 * MINUTE);
});

test('a started sitting whose answers were all cleared still records a timeout after reload', () => {
  const storage = sharedStorage();
  const clock = makeClock(START);
  const certifications = certificationData(30);
  certifications.assessmentsById['mock-a'].questions.push({ id: 'q3', domain: 'd1', type: 'multiple', prompt: 'Three?', options: ['a', 'b', 'c'], correct: [0, 1] });
  const tab = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  tab.answer('q3', 0);
  assert.deepEqual(storedMeta(storage).draft.answers, { q3: [] });
  clock.time += 31 * MINUTE;
  const back = loadTab({ storage, clock, page: 'assessment', search: '?id=mock-a', certifications });
  back.tick();
  const attempts = storedAttempts(storage);
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].timedOut, true);
  assert.match(back.el('assessmentMount').innerHTML, /PRACTICE RESULT/);
});
