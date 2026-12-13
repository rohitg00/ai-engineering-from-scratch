const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const lessonApi = require('../api/lesson');
const certificationApi = require('../api/certification');
const ogApi = require('../api/og');
const ogCards = require('../lib/og-cards');
const { parseMd, prerenderedCode } = require('../site/lesson-markdown');
const manuals = require('../site/build-manuals.js');
const { buildData: buildProjectData } = require('../site/build-projects.js');
const translations = require('../lib/lesson-translations');
const build = require('../site/build.js');
const { lessonCleanPath } = require('../lib/hub-routes');
const { collectCoverage } = require('../site/fetch-translation-coverage.js');
const { compareCoverage, compareBuildCoverage } = require('../scripts/check_translation_coverage.js');

const ROOT = path.join(__dirname, '..');
const PERCEPTRON = 'phases/03-deep-learning-core/01-the-perceptron';
const PERCEPTRON_CLEAN = '/learn/deep-learning-core/the-perceptron';

function makeAssets() {
  return {
    lesson: {
      template: [
        '<!DOCTYPE html><html><head>',
        '<!-- AIFS:LESSON-SEO:START --><title>Fallback</title><!-- AIFS:LESSON-SEO:END -->',
        '</head><body><main><div id="lessonContent">',
        '<!-- AIFS:LESSON-FALLBACK:START --><p>Loading</p><!-- AIFS:LESSON-FALLBACK:END -->',
        '</div><!-- AIFS:LESSON-HUBS:START --><!-- AIFS:LESSON-HUBS:END --></main></body></html>',
      ].join('\n'),
      manifest: {
        version: 1,
        certificationTrackIds: ['claude-example'],
        lessons: {
          'phases/01-math/01-vectors': {
            path: 'phases/01-math/01-vectors',
            title: 'Vectors & <Matrices>',
            seoTitle: 'Vectors & Matrices - AI Engineering from Scratch',
            description: 'Build vector operations from first principles.',
            excerpt: 'See how direction and magnitude become useful model inputs.',
            context: { kind: 'course', phaseId: 1, phaseName: 'Math Foundations' },
            previous: null,
            next: { path: 'phases/01-math/02-calculus', title: 'Calculus' },
            learningPathIds: ['math', 'model-context-protocol'],
            fromTrackIds: ['claude-example'],
            sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/phases/01-math/01-vectors',
            canonicalUrl: 'https://aiengineeringfromscratch.com/learn/math/vectors',
          },
          'phases/07-transformers/09-vectors': {
            path: 'phases/07-transformers/09-vectors',
            title: 'Vectors & <Matrices>',
            seoTitle: 'Vectors & Matrices - Transformers Deep Dive',
            description: 'Apply vector operations inside transformer representations.',
            excerpt: 'Connect vector geometry to attention and representation learning.',
            context: { kind: 'course', phaseId: 7, phaseName: 'Transformers Deep Dive' },
            previous: null,
            next: null,
            learningPathIds: [],
            fromTrackIds: [],
            canonicalUrl: 'https://aiengineeringfromscratch.com/learn/transformers/vectors',
          },
          'certifications/claude/lessons/01-models': {
            path: 'certifications/claude/lessons/01-models',
            title: 'Model Decisions',
            seoTitle: 'Model Decisions - AI Engineering from Scratch',
            description: 'Choose model boundaries from requirements and evidence.',
            excerpt: 'A certification lesson about model selection and system boundaries.',
            context: {
              kind: 'certification',
              programName: 'Independent Claude Certification Preparation',
              trackIds: ['claude-example'],
            },
            previous: null,
            next: { path: 'phases/14-agent-engineering/01-the-agent-loop', title: 'The Agent Loop' },
            navigationByTrack: {
              'claude-example': {
                previous: null,
                next: { path: 'certifications/claude/lessons/02-tools', title: 'Tool Decisions' },
              },
            },
            learningPathIds: [],
            fromTrackIds: [],
            sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/certifications/claude/lessons/01-models',
            canonicalUrl: 'https://aiengineeringfromscratch.com/lesson?path=certifications%2Fclaude%2Flessons%2F01-models',
          },
        },
      },
      languageCodes: ['en', 'hi'],
    },
    certification: {
      template: [
        '<!DOCTYPE html><html><head>',
        '<!-- AIFS:CERTIFICATION-SEO:START --><title>Fallback</title><!-- AIFS:CERTIFICATION-SEO:END -->',
        '</head><body><main><section id="trackHero">',
        '<!-- AIFS:CERTIFICATION-FALLBACK:START --><p>Loading</p><!-- AIFS:CERTIFICATION-FALLBACK:END -->',
        '</section></main></body></html>',
      ].join('\n'),
      manifest: {
        version: 1,
        tracks: {
          'claude-example': {
            id: 'claude-example',
            slug: 'example',
            examCode: 'EXAMPLE',
            title: 'Example Architecture Track',
            seoTitle: 'Example Architecture Track - AI Engineering from Scratch',
            description: 'Independent preparation through practical architecture decisions.',
            excerpt: 'Move from blueprint domains to evidence-backed engineering work.',
            canonicalUrl: 'https://aiengineeringfromscratch.com/certification?id=claude-example',
            lessons: [
              { path: 'certifications/claude/lessons/01-models', title: 'Model Decisions' },
              { path: 'phases/14-agent-engineering/01-the-agent-loop', title: 'The Agent Loop' },
            ],
          },
        },
      },
    },
  };
}

function withSecondProgram(assets) {
  assets.lesson.manifest.certificationTrackIds.push('mcpa-example');
  assets.lesson.manifest.lessons['certifications/mcpa/lessons/01-discovery'] = {
    path: 'certifications/mcpa/lessons/01-discovery',
    title: 'Discovery Decisions',
    seoTitle: 'Discovery Decisions - AI Engineering from Scratch',
    description: 'Negotiate protocol capabilities on every request instead of once per session.',
    excerpt: 'A certification lesson about stateless discovery and capability negotiation.',
    context: {
      kind: 'certification',
      programName: 'Independent MCPA Certification Preparation',
      trackIds: ['mcpa-example'],
    },
    previous: null,
    next: null,
    navigationByTrack: {
      'mcpa-example': {
        previous: null,
        next: { path: 'certifications/mcpa/lessons/02-tools', title: 'Tool Contracts' },
      },
    },
    learningPathIds: [],
    fromTrackIds: [],
    sourceUrl: 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/certifications/mcpa/lessons/01-discovery',
    canonicalUrl: 'https://aiengineeringfromscratch.com/lesson?path=certifications%2Fmcpa%2Flessons%2F01-discovery',
  };
  assets.certification.manifest.tracks['mcpa-example'] = {
    id: 'mcpa-example',
    slug: 'mcpa-example',
    examCode: 'MCPA',
    title: 'Example Protocol Track',
    seoTitle: 'Example Protocol Track - AI Engineering from Scratch',
    description: 'Independent preparation through practical protocol decisions.',
    excerpt: 'Move from protocol blueprint domains to working hosts, clients, and servers.',
    canonicalUrl: 'https://aiengineeringfromscratch.com/certification?id=mcpa-example',
    lessons: [
      { path: 'certifications/mcpa/lessons/01-discovery', title: 'Discovery Decisions' },
      { path: 'phases/13-tools-and-protocols/06-mcp-fundamentals', title: 'MCP Fundamentals' },
    ],
  };
  return assets;
}

function recorder() {
  const response = { statusCode: 200, headers: {}, body: undefined };
  const res = {
    setHeader(name, value) {
      response.headers[String(name).toLowerCase()] = String(value);
    },
    end(body) {
      response.body = body == null ? '' : String(body);
    },
  };
  Object.defineProperty(res, 'statusCode', {
    get() { return response.statusCode; },
    set(value) { response.statusCode = value; },
  });
  return { response, res };
}

function invoke(handler, req) {
  const { response, res } = recorder();
  handler(req, res);
  return response;
}

async function invokeAsync(handler, req) {
  const { response, res } = recorder();
  await handler(req, res);
  return response;
}

test('lesson structured data states the type, time, and objectives when the lesson has them', function () {
  const read = function (assets) {
    const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
    const response = invoke(handler, { method: 'GET', url: '/learn/math/vectors', query: {} });
    assert.equal(response.statusCode, 200);
    return JSON.parse(response.body.match(/<script type="application\/ld\+json" id="lessonJsonLd">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  };
  const bare = read(makeAssets());
  for (const field of ['learningResourceType', 'timeRequired', 'teaches', 'dateModified', 'author']) assert.equal(field in bare, false, field);
  const assets = makeAssets();
  const entry = assets.lesson.manifest.lessons['phases/01-math/01-vectors'];
  entry.context.type = 'Learn';
  entry.learningResourceType = 'Build';
  entry.timeRequired = 'PT75M';
  entry.dateModified = '2026-11-09';
  entry.teaches = ['Add two vectors.', 'Explain </script> safely.'];
  const full = read(assets);
  assert.equal(full.learningResourceType, 'Build');
  assert.equal(full.timeRequired, 'PT75M');
  assert.equal(full.dateModified, '2026-11-09');
  entry.dateModified = 'yesterday';
  assert.equal('dateModified' in read(assets), false);
  assert.deepEqual(full.teaches, entry.teaches);
});

test('lesson route renders unique crawlable HTML with a path-only canonical', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?learningPath=math&lang=hi',
    query: { learningPath: 'math', lang: 'hi' },
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.headers['cache-control'], /s-maxage=86400/);
  assert.match(response.body, /<title>Vectors &amp; Matrices - AI Engineering from Scratch<\/title>/);
  assert.match(response.body, /rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/learn\/math\/vectors"/);
  assert.doesNotMatch(response.body, /canonical"[^>]+learningPath=/);
  assert.match(response.body, /<head>\n  <base href="\/">\n  <meta name="aifs-lesson-path" content="phases\/01-math\/01-vectors">/);
  assert.equal((response.body.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(response.body, /<h1>Vectors &amp; &lt;Matrices&gt; - Math Foundations<\/h1>/);
  assert.match(response.body, /"@type":"LearningResource"/);
  assert.match(response.body, /"@type":"BreadcrumbList"/);
  assert.doesNotMatch(response.body, /"@type":"Person"|#person|rohitghumare\.com/);
  assert.doesNotMatch(response.body, /<script>Vectors/);
  assert.match(response.body, /href="\/learn\/math\/calculus\?learningPath=math&amp;lang=hi"/);
  assert.doesNotMatch(response.body, /path=phases%2F01-math%2F02-calculus/);
});

test('lesson route keeps certification navigation inside the selected track', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/lesson?path=certifications%2Fclaude%2Flessons%2F01-models&track=claude-example',
    query: { path: 'certifications/claude/lessons/01-models', track: 'claude-example' },
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /path=certifications%2Fclaude%2Flessons%2F02-tools&amp;track=claude-example/);
  assert.doesNotMatch(response.body, /path=phases%2F14-agent-engineering%2F01-the-agent-loop/);
  assert.doesNotMatch(response.body, /canonical"[^>]+track=/);
});

test('lesson route serves every certification program and keeps its track navigation', function () {
  const assets = withSecondProgram(makeAssets());
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/lesson?path=certifications%2Fmcpa%2Flessons%2F01-discovery&track=mcpa-example',
    query: { path: 'certifications/mcpa/lessons/01-discovery', track: 'mcpa-example' },
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/lesson\?path=certifications%2Fmcpa%2Flessons%2F01-discovery"/);
  assert.match(response.body, /path=certifications%2Fmcpa%2Flessons%2F02-tools&amp;track=mcpa-example/);
});

test('lesson route disambiguates duplicate H1 values across pages', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const first = invoke(handler, { method: 'GET', url: '/learn/math/vectors' });
  const second = invoke(handler, { method: 'GET', url: '/learn/transformers/vectors' });
  const firstHeading = first.body.match(/<h1>(.*?)<\/h1>/)[1];
  const secondHeading = second.body.match(/<h1>(.*?)<\/h1>/)[1];

  assert.notEqual(firstHeading, secondHeading);
  assert.equal(firstHeading, 'Vectors &amp; &lt;Matrices&gt; - Math Foundations');
  assert.equal(secondHeading, 'Vectors &amp; &lt;Matrices&gt; - Transformers Deep Dive');
});

test('production lesson manifest yields one distinct server heading per URL', function () {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'lesson-seo.json'), 'utf8'));
  const headings = Object.values(manifest.lessons).map(function (entry) {
    return lessonApi.lessonHeading(entry, manifest);
  });

  assert.equal(headings.length, Object.keys(manifest.lessons).length);
  assert.equal(new Set(headings).size, headings.length);
  assert.ok(Array.isArray(manifest.certificationTrackIds));
  assert.ok(manifest.certificationTrackIds.length > 0);
  Object.values(manifest.lessons).forEach(function (entry) {
    assert.ok(Array.isArray(entry.learningPathIds), entry.path);
    assert.ok(Array.isArray(entry.fromTrackIds), entry.path);
  });
});

test('legacy lesson route keeps one navigation mode plus language and local TTS state', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/api/lesson?legacy=1&path=phases%2F01-math%2F01-vectors&learningPath=math&fromTrack=claude-example&lang=hi&ttsTest=silent&utm_source=old-link',
    query: {
      legacy: '1',
      path: 'phases/01-math/01-vectors',
      learningPath: 'math',
      fromTrack: 'claude-example',
      lang: 'hi',
      ttsTest: 'silent',
      utm_source: 'old-link',
    },
    headers: { host: '127.0.0.1:4277' },
  });

  assert.equal(response.statusCode, 308);
  assert.equal(response.headers.location, '/learn/math/vectors?learningPath=math&lang=hi&ttsTest=silent');
  assert.equal(response.body, '');
});

test('lesson route normalizes unknown or unsupported query context before caching HTML', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const unknown = invoke(handler, {
    method: 'GET',
    url: '/lesson?path=phases%2F01-math%2F01-vectors&learningPath=math&lang=hi&ttsTest=silent&utm_source=random',
  });
  assert.equal(unknown.statusCode, 308);
  assert.equal(unknown.headers.location, '/learn/math/vectors?learningPath=math&lang=hi');
  assert.equal(unknown.body, '');

  const unknownClean = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?learningPath=math&lang=hi&ttsTest=silent&utm_source=random',
  });
  assert.equal(unknownClean.statusCode, 308);
  assert.equal(unknownClean.headers.location, '/learn/math/vectors?learningPath=math&lang=hi');
  assert.equal(unknownClean.body, '');

  const unsupported = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?fromTrack=missing-track&learningPath=missing-path&lang=zz&ttsTest=verbose',
    query: {
      fromTrack: 'missing-track',
      learningPath: 'missing-path',
      lang: 'zz',
      ttsTest: 'verbose',
    },
  });
  assert.equal(unsupported.statusCode, 308);
  assert.equal(unsupported.headers.location, '/learn/math/vectors');

  const certificationLanguage = invoke(handler, {
    method: 'GET',
    query: {
      path: 'certifications/claude/lessons/01-models',
      track: 'claude-example',
      lang: 'hi',
    },
  });
  assert.equal(certificationLanguage.statusCode, 308);
  assert.equal(certificationLanguage.headers.location, '/lesson?path=certifications%2Fclaude%2Flessons%2F01-models&track=claude-example');

  const silentTts = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?ttsTest=silent',
    query: { ttsTest: 'silent' },
    headers: { host: 'localhost:4277' },
  });
  assert.equal(silentTts.statusCode, 200);

  const deployedTts = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?ttsTest=silent',
    headers: { host: 'aiengineeringfromscratch.com' },
  });
  assert.equal(deployedTts.statusCode, 308);
  assert.equal(deployedTts.headers.location, '/learn/math/vectors');

  const legacyDeployedTts = invoke(handler, {
    method: 'GET',
    url: '/lesson?path=phases%2F01-math%2F01-vectors&ttsTest=silent',
    headers: { host: 'aiengineeringfromscratch.com' },
  });
  assert.equal(legacyDeployedTts.statusCode, 308);
  assert.equal(legacyDeployedTts.headers.location, '/learn/math/vectors');
});

test('lesson route canonicalizes valid query parameter order before caching HTML', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?lang=hi&learningPath=math',
  });

  assert.equal(response.statusCode, 308);
  assert.equal(response.headers.location, '/learn/math/vectors?learningPath=math&lang=hi');
  assert.equal(response.body, '');

  const legacy = invoke(handler, {
    method: 'GET',
    url: '/lesson?lang=hi&path=phases/01-math/01-vectors&learningPath=math',
  });

  assert.equal(legacy.statusCode, 308);
  assert.equal(legacy.headers.location, '/learn/math/vectors?learningPath=math&lang=hi');
  assert.equal(legacy.body, '');
});

test('lesson route keeps certification return context on supplemental course lessons', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?fromTrack=claude-example&lang=hi',
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /fromTrack=claude-example&amp;lang=hi/);
});

test('lesson route rejects certification return context outside its actual supplemental lessons', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/transformers/vectors?fromTrack=claude-example',
  });

  assert.equal(response.statusCode, 308);
  assert.equal(response.headers.location, '/learn/transformers/vectors');
});

test('lesson route rejects learning paths that do not contain the lesson', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?learningPath=using-coding-agents',
  });

  assert.equal(response.statusCode, 308);
  assert.equal(response.headers.location, '/learn/math/vectors');
});

test('lesson route redirects the former MCP path name to the canonical path ID', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors?learningPath=mcp-engineering',
  });

  assert.equal(response.statusCode, 308);
  assert.equal(response.headers.location, '/learn/math/vectors?learningPath=model-context-protocol');
});

test('lesson route redirects equivalent raw path encodings to one cache key', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  for (const encodedPath of ['phases/01-math/01-vectors', 'phases%2f01-math%2f01-vectors']) {
    const response = invoke(handler, {
      method: 'GET',
      url: `/lesson?path=${encodedPath}`,
    });
    assert.equal(response.statusCode, 308);
    assert.equal(response.headers.location, '/learn/math/vectors');
  }
});

test('clean lesson route accepts every request shape the host rewrite can produce', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const query = { cleanPhase: 'math', cleanLesson: 'vectors' };
  const shapes = [
    { url: '/learn/math/vectors' },
    { url: '/learn/math/vectors', query },
    { url: '/learn/math/vectors?cleanPhase=math&cleanLesson=vectors', query },
    { url: '/api/lesson?cleanPhase=math&cleanLesson=vectors', query },
    { url: '/learn/math/vectors', query: { cleanPhase: ['math', 'math'], cleanLesson: ['vectors', 'vectors'] } },
  ];
  for (const shape of shapes) {
    const response = invoke(handler, Object.assign({ method: 'GET' }, shape));
    assert.equal(response.statusCode, 200, JSON.stringify(shape));
  }
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const rewrite = config.rewrites.find(function (rule) { return rule.source.startsWith('/learn/'); });
  assert.equal(rewrite.source, '/learn/:cleanPhase([a-z0-9-]+)/:cleanLesson([a-z0-9-]+)');
  assert.equal(rewrite.destination, '/api/lesson?cleanPhase=:cleanPhase&cleanLesson=:cleanLesson');
  const spoofed = invoke(handler, { method: 'GET', url: '/lesson?cleanPhase=math&cleanLesson=vectors', query });
  assert.equal(spoofed.statusCode, 404);
});

test('the playground query survives both rewrite shapes and every redirect ends on a page', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const request = function (location, destination) {
    const url = new URL(location, 'https://aiengineeringfromscratch.com');
    const clean = /^\/learn\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(url.pathname);
    const params = new URLSearchParams(url.search);
    if (clean) {
      params.append('cleanPhase', clean[1]);
      params.append('cleanLesson', clean[2]);
    }
    const query = {};
    for (const name of new Set(params.keys())) {
      const values = params.getAll(name);
      query[name] = values.length === 1 ? values[0] : values;
    }
    return { method: 'GET', url: clean && destination ? `/api/lesson?${params}` : location, query };
  };
  const land = function (location, destination) {
    const hops = [];
    let response = invoke(handler, request(location, destination));
    while (response.statusCode === 308 && hops.length < 3) {
      hops.push(response.headers.location);
      response = invoke(handler, request(response.headers.location, destination));
    }
    return { status: response.statusCode, hops };
  };
  for (const destination of [false, true]) {
    assert.deepEqual(land('/learn/math/vectors?playground=1', destination), { status: 200, hops: [] });
    assert.deepEqual(land('/learn/math/vectors?learningPath=math&playground=1', destination), { status: 200, hops: [] });
    assert.deepEqual(land('/learn/math/vectors?playground=1&learningPath=math', destination), { status: 200, hops: ['/learn/math/vectors?learningPath=math&playground=1'] });
    assert.deepEqual(land('/lesson?path=phases%2F01-math%2F01-vectors&playground=1', destination), { status: 200, hops: ['/learn/math/vectors?playground=1'] });
    assert.deepEqual(land('/api/lesson?legacy=1&path=phases%2F01-math%2F01-vectors&playground=1', destination), { status: 200, hops: ['/learn/math/vectors?playground=1'] });
    assert.deepEqual(land('/learn/math/vectors?playground=1&utm_source=feed', destination), { status: 200, hops: ['/learn/math/vectors?playground=1'] });
    for (const value of ['yes', '', '0', '1&playground=1']) {
      assert.deepEqual(land(`/learn/math/vectors?playground=${value}`, destination), { status: 200, hops: ['/learn/math/vectors'] }, value);
    }
  }
});

test('lesson route supports HEAD and rejects unsupported methods', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const head = invoke(handler, { method: 'HEAD', url: '/learn/math/vectors' });
  assert.equal(head.statusCode, 200);
  assert.equal(head.body, '');
  assert.ok(Number(head.headers['content-length']) > 0);

  const post = invoke(handler, { method: 'POST', url: '/learn/math/vectors' });
  assert.equal(post.statusCode, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
  assert.equal(post.headers['cache-control'], 'no-store');
});

test('lesson route returns recoverable 404s and reloads injected fixture assets', function () {
  const assets = makeAssets();
  let loadCount = 0;
  const handler = lessonApi.createHandler({
    loadAssets: function () {
      loadCount += 1;
      return assets.lesson;
    },
  });
  const missing = invoke(handler, { method: 'GET', url: '/learn/math/missing' });
  assert.equal(missing.statusCode, 404);
  assert.equal(missing.headers['cache-control'], 'no-store');
  assert.match(missing.body, /href="\/sitemap\.xml"/);
  assert.match(missing.body, /href="\/llms\.txt"/);

  const traversal = invoke(handler, { method: 'GET', query: { path: '../site/lesson' } });
  assert.equal(traversal.statusCode, 404);

  const initial = invoke(handler, { method: 'GET', url: '/learn/math/vectors' });
  assert.equal(initial.statusCode, 200);

  assets.lesson.template = '<!DOCTYPE html><html><body>marker missing</body></html>';
  const broken = invoke(handler, { method: 'GET', url: '/learn/math/vectors' });
  assert.equal(broken.statusCode, 500);
  assert.equal(broken.headers['cache-control'], 'no-store');
  assert.equal(loadCount, 3);
});

function fallbackRegion(html) {
  const match = html.match(/<!-- AIFS:LESSON-FALLBACK:START -->([\s\S]*?)<!-- AIFS:LESSON-FALLBACK:END -->/);
  assert.ok(match, 'fallback region');
  return match[1];
}

function visibleWords(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(function (token) { return /[A-Za-z0-9]/.test(token); }).length;
}

function embeddedMarkdown(html) {
  const match = html.match(/<script type="application\/json" id="lessonMarkdown">([\s\S]*?)<\/script>/);
  return match ? match[1] : null;
}

function productionAssets(readMarkdown) {
  return Object.assign({}, lessonApi.loadProductionAssets(), { readMarkdown });
}

test('lesson route serves the full lesson body, headings, and code to crawlers', function () {
  const lessonUrl = PERCEPTRON_CLEAN;
  const full = invoke(lessonApi, { method: 'GET', url: lessonUrl, headers: { host: 'aiengineeringfromscratch.com' } });
  const summary = invoke(lessonApi.createHandler({ loadAssets: function () { return productionAssets(); } }), { method: 'GET', url: lessonUrl });
  assert.equal(full.statusCode, 200);
  assert.equal(summary.statusCode, 200);

  const region = fallbackRegion(full.body);
  const markdown = fs.readFileSync(path.join(ROOT, PERCEPTRON, 'docs', 'en.md'), 'utf8');
  const codeFile = path.join(ROOT, 'site', 'lesson-code', `${PERCEPTRON}.json`);
  const blocks = fs.existsSync(codeFile) ? JSON.parse(fs.readFileSync(codeFile, 'utf8')).blocks : null;
  const body = parseMd(markdown, { renderCode: prerenderedCode(blocks) }).replace(/<h1 id="[^"]*">[\s\S]*?<\/h1>/, '<h1>The Perceptron</h1>');
  assert.ok(region.includes(body), 'the server HTML holds the whole rendered lesson');
  assert.equal((region.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(region, /<h1>The Perceptron<\/h1>/);
  assert.match(region, /<h2 id="the-concept" class="">The Concept<\/h2>/);
  assert.match(region, /<h3 id="the-xor-problem">The XOR Problem<\/h3>/);
  assert.match(region, /<div class="cb" data-kind="code" data-lang="python"><div class="cb-head"><span class="cb-label">python<\/span><button type="button" class="cb-copy">Copy<\/button><\/div><pre><code>[\s\S]*?<span class="(?:syn-keyword|k)">class<\/span> (?:<span class="f">)?Perceptron(?:<\/span>)?:/);
  assert.doesNotMatch(region, /data-code=/);
  assert.match(region, /XOR was unsolvable by single-layer networks/);
  assert.match(region, /class="lesson-nav-btn next"/);
  assert.ok(visibleWords(region) > 1500, 'full lesson text');
  assert.ok(visibleWords(region) > 5 * visibleWords(fallbackRegion(summary.body)), 'much longer than the summary fallback');
  assert.deepEqual(JSON.parse(embeddedMarkdown(full.body)), { path: PERCEPTRON, lang: 'en', markdown });
  assert.match(full.body, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/learn\/deep-learning-core\/the-perceptron">/);
  assert.match(full.body, /"@type":"LearningResource"/);
});

test('lesson route keeps the summary fallback when Markdown is unreadable', function () {
  const reads = [];
  const unreadable = invoke(lessonApi.createHandler({ loadAssets: function () {
    return productionAssets(function (lessonPath) {
      reads.push(lessonPath);
      throw new Error('ENOENT');
    });
  } }), { method: 'GET', url: PERCEPTRON_CLEAN });
  const summary = invoke(lessonApi.createHandler({ loadAssets: function () { return productionAssets(); } }), {
    method: 'GET',
    url: PERCEPTRON_CLEAN,
  });
  assert.deepEqual(reads, [PERCEPTRON]);
  assert.equal(unreadable.statusCode, 200);
  assert.equal(unreadable.body, summary.body);
  assert.equal(embeddedMarkdown(unreadable.body), null);
  assert.match(fallbackRegion(unreadable.body), /<p class="motto">/);

  const english = invoke(lessonApi, { method: 'GET', url: PERCEPTRON_CLEAN + '?lang=en' });
  assert.equal(english.statusCode, 308);
  assert.equal(english.headers.location, PERCEPTRON_CLEAN);

  const legacy = invoke(lessonApi, { method: 'GET', url: '/lesson?path=' + encodeURIComponent(PERCEPTRON) + '&lang=en' });
  assert.equal(legacy.statusCode, 308);
  assert.equal(legacy.headers.location, PERCEPTRON_CLEAN);
});

test('lesson route never reads Markdown for paths outside the manifest', function () {
  const assets = makeAssets();
  const reads = [];
  assets.lesson.readMarkdown = function (lessonPath) {
    reads.push(lessonPath);
    return '# Vectors\n';
  };
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  for (const lessonPath of ['phases/01-math/99-missing', '../site/lesson', 'phases/01-math/01-vectors/../../02-x', 'certifications/claude/lessons/99-missing']) {
    const response = invoke(handler, { method: 'GET', query: { path: lessonPath } });
    assert.equal(response.statusCode, 404, lessonPath);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.match(response.body, /<meta name="robots" content="noindex">/);
    assert.match(response.body, /href="\/sitemap\.xml"/);
  }
  assert.deepEqual(reads, []);

  const production = invoke(lessonApi, { method: 'GET', url: '/lesson?path=phases%2F03-deep-learning-core%2F99-not-a-lesson' });
  assert.equal(production.statusCode, 404);
  assert.equal(production.headers['cache-control'], 'no-store');
  assert.doesNotMatch(production.body, /lessonMarkdown/);
});

test('embedded lesson Markdown cannot close its script tag', function () {
  const assets = makeAssets();
  const markdown = [
    '# Vectors',
    '',
    '> A </script><script>alert(1)</script> motto with <!-- a comment --> and ]]> and \u2028 inside.',
    '',
    '## Build It',
    '',
    '```html',
    '</script><img src=x onerror=alert(2)>',
    '```',
    '',
  ].join('\n');
  assets.lesson.readMarkdown = function () { return markdown; };
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, { method: 'GET', url: '/learn/math/vectors' });
  assert.equal(response.statusCode, 200);

  const embedded = embeddedMarkdown(response.body);
  assert.ok(embedded);
  assert.doesNotMatch(embedded, /[<>]/);
  assert.deepEqual(JSON.parse(embedded), { path: 'phases/01-math/01-vectors', lang: 'en', markdown });
  assert.equal((response.body.match(/<script\b/g) || []).length, 2);
  assert.doesNotMatch(fallbackRegion(response.body), /<script>alert|<img src=x/);
  assert.match(fallbackRegion(response.body).replace(/<\/?span[^>]*>/g, ''), /&lt;\/script&gt;&lt;img src=x onerror=alert\(2\)&gt;/);
  assert.match(fallbackRegion(response.body), /<h1>Vectors &amp; &lt;Matrices&gt; - Math Foundations<\/h1>/);
});

test('certification lessons render the body and disclaimer without a duplicate Markdown payload', function () {
  const assets = makeAssets();
  const lessonPath = 'certifications/claude/lessons/01-models';
  assets.lesson.manifest.lessons[lessonPath].context.disclaimer = 'Independent preparation that is not affiliated with the exam provider.';
  assets.lesson.readMarkdown = function (requested) {
    assert.equal(requested, lessonPath);
    return '# Model Decisions\n\n> Choose models from evidence.\n\n## Practice Lab\n\nScore three options.\n';
  };
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, { method: 'GET', query: { path: lessonPath, track: 'claude-example' } });
  const region = fallbackRegion(response.body);
  assert.equal(response.statusCode, 200);
  assert.match(region, /<aside class="cert-notice lesson-cert-notice"[^>]*><strong>Independent preparation<\/strong><p>Independent preparation that is not affiliated with the exam provider\.<\/p><\/aside>/);
  assert.match(region, /<h2 id="practice-lab" class="">Practice Lab<\/h2>/);
  assert.match(region, /path=certifications%2Fclaude%2Flessons%2F02-tools&amp;track=claude-example/);
  assert.equal(embeddedMarkdown(response.body), null);
});

test('lesson template renders through the shared Markdown module', function () {
  const template = fs.readFileSync(path.join(ROOT, 'site', 'lesson.html'), 'utf8');
  const moduleTag = template.indexOf('<script src="lesson-markdown.js?v=');
  assert.ok(moduleTag > 0);
  assert.ok(moduleTag < template.indexOf('window.AIFSLessonMarkdown.parseMd(md, { renderCode: window.AIFSLessonMarkdown.prerenderedCode(codeBlocks) })'));
  assert.doesNotMatch(template, /function (?:parseMd|inlineFormat|highlightSyntax|renderCodeBlock|splitTableRow)\(/);
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const included = config.functions['api/lesson.js'].includeFiles;
  for (const pattern of ['site/lesson-markdown.js', 'phases/*/*/docs/en.md', 'certifications/*/lessons/*/docs/en.md']) {
    assert.ok(included.includes(pattern), pattern);
  }
});

test('shared Markdown renderer escapes text exactly like the DOM serializer', function () {
  const html = parseMd('```mermaid\nA["x & y"] --> B[\'<b>\u00a0\']\n```\n');
  assert.equal(html, '<div class="mermaid-container"><div class="mermaid-block" data-mermaid-index="1"><div class="mermaid-toolbar">'
    + '<button type="button" class="mermaid-btn mermaid-expand" data-mermaid-index="1">Expand</button></div>'
    + '<pre class="mermaid mermaid-source" id="mermaid-1">A["x &amp; y"] --&gt; B[\'&lt;b&gt;&nbsp;\']</pre>'
    + '<div class="mermaid-render" id="mermaid-render-1"></div></div></div>');
});

test('sitemap lists ready manuals at their canonical URLs and every ready project', function (t) {
  const sitemap = fs.readFileSync(path.join(ROOT, 'site', 'sitemap.xml'), 'utf8');
  const locs = new Set(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), function (match) { return match[1].replace(/&amp;/g, '&'); }));

  const ready = manuals.loadAll().filter(function (manual) { return manual.status === 'ready'; });
  assert.ok(ready.length > 0);
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-sitemap-manuals-'));
  t.after(function () { fs.rmSync(site, { recursive: true, force: true }); });
  manuals.writeWeb(ready, site);
  for (const page of ['manuals.html'].concat(ready.map(function (manual) { return `manual-${manual.id}.html`; }))) {
    const canonical = fs.readFileSync(path.join(site, page), 'utf8').match(/<link rel="canonical" href="([^"]+)">/)[1];
    assert.ok(locs.has(canonical), canonical);
  }

  const projectIds = buildProjectData().projects.map(function (project) { return project.id; }).sort();
  const sitemapProjects = Array.from(locs)
    .filter(function (loc) { return loc.startsWith('https://aiengineeringfromscratch.com/projects/'); })
    .map(function (loc) { return loc.split('/').pop(); })
    .sort();
  assert.ok(projectIds.length > 0);
  assert.deepEqual(sitemapProjects, projectIds);
  const today = new Date().toISOString().slice(0, 10);
  for (const entry of sitemap.split('<url>').slice(1)) {
    const date = (entry.match(/<lastmod>([^<]*)<\/lastmod>/) || [])[1];
    if (date === undefined) continue;
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(date <= today, date);
  }
  assert.doesNotMatch(sitemap, /project(?:\.html)?\?id=/);
});

test('certification route renders a crawlable track with an id-only canonical', function () {
  const assets = makeAssets();
  const handler = certificationApi.createHandler({ loadAssets: function () { return assets.certification; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/certification?id=claude-example',
    query: { id: 'claude-example' },
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.headers['cache-control'], /s-maxage=86400/);
  assert.match(response.body, /rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/certification\?id=claude-example"/);
  assert.doesNotMatch(response.body, /canonical"[^>]+result=/);
  assert.equal((response.body.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(response.body, /"@type":"Course"/);
  assert.match(response.body, /"@type":"CollectionPage"/);
  assert.match(response.body, /path=certifications%2Fclaude%2Flessons%2F01-models&amp;track=claude-example/);
  assert.match(response.body, /path=phases%2F14-agent-engineering%2F01-the-agent-loop&amp;fromTrack=claude-example/);
});

test('certification route links a second program\'s own lessons in track context', function () {
  const assets = withSecondProgram(makeAssets());
  const handler = certificationApi.createHandler({ loadAssets: function () { return assets.certification; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/certification?id=mcpa-example',
    query: { id: 'mcpa-example' },
  });

  assert.equal(response.statusCode, 200);
  assert.match(response.body, /path=certifications%2Fmcpa%2Flessons%2F01-discovery&amp;track=mcpa-example/);
  assert.match(response.body, /path=phases%2F13-tools-and-protocols%2F06-mcp-fundamentals&amp;fromTrack=mcpa-example/);
});

test('certification route strips unknown query parameters before serving cached HTML', function () {
  const assets = makeAssets();
  const handler = certificationApi.createHandler({ loadAssets: function () { return assets.certification; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/certification?id=claude-example&result=latest&utm_source=random',
    query: { id: 'claude-example', result: 'latest', utm_source: 'random' },
  });

  assert.equal(response.statusCode, 308);
  assert.equal(response.headers.location, '/certification?id=claude-example');
  assert.equal(response.body, '');
});

test('certification route redirects legacy and alias URLs to the canonical ID', function () {
  const assets = makeAssets();
  const handler = certificationApi.createHandler({ loadAssets: function () { return assets.certification; } });
  const alias = invoke(handler, { method: 'GET', query: { id: 'EXAMPLE' } });
  const track = invoke(handler, { method: 'GET', query: { track: 'example' } });
  const legacy = invoke(handler, { method: 'GET', query: { legacy: '1', id: 'claude-example' } });

  [alias, track, legacy].forEach(function (response) {
    assert.equal(response.statusCode, 308);
    assert.equal(response.headers.location, '/certification?id=claude-example');
    assert.equal(response.body, '');
  });
});

test('certification route returns recoverable 404s and rejects unsupported methods', function () {
  const assets = makeAssets();
  const handler = certificationApi.createHandler({ loadAssets: function () { return assets.certification; } });
  const missing = invoke(handler, { method: 'GET', query: { id: 'missing-track' } });
  assert.equal(missing.statusCode, 404);
  assert.equal(missing.headers['cache-control'], 'no-store');
  assert.match(missing.body, /href="\/certifications\.html"/);

  const traversal = invoke(handler, { method: 'GET', query: { id: '../secret' } });
  assert.equal(traversal.statusCode, 404);

  const post = invoke(handler, { method: 'PATCH', query: { id: 'claude-example' } });
  assert.equal(post.statusCode, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
});

test('certification route fails closed and reloads injected fixture assets', function () {
  const assets = makeAssets();
  let loadCount = 0;
  const handler = certificationApi.createHandler({
    loadAssets: function () {
      loadCount += 1;
      return assets.certification;
    },
  });
  const initial = invoke(handler, { method: 'GET', query: { id: 'claude-example' } });
  assert.equal(initial.statusCode, 200);

  assets.certification.template = '<!DOCTYPE html><html><body>marker missing</body></html>';
  const broken = invoke(handler, { method: 'GET', query: { id: 'claude-example' } });
  assert.equal(broken.statusCode, 500);
  assert.equal(broken.headers['cache-control'], 'no-store');
  assert.equal(loadCount, 2);
});

test('deployment routes extensionless pages through handlers and redirects legacy HTML URLs', function () {
  const repoRoot = path.join(__dirname, '..');
  const config = JSON.parse(fs.readFileSync(path.join(repoRoot, 'vercel.json'), 'utf8'));
  const rewrites = new Map(config.rewrites.map(function (rule) { return [rule.source, rule.destination]; }));
  const routes = new Map(config.routes.map(function (rule) { return [rule.src, rule]; }));
  assert.equal(rewrites.get('/lesson'), '/api/lesson');
  assert.equal(rewrites.get('/certification'), '/api/certification');
  assert.deepEqual(routes.get('/lesson\\.html'), {
    src: '/lesson\\.html',
    methods: ['GET', 'HEAD'],
    dest: '/api/lesson?legacy=1',
  });
  assert.deepEqual(routes.get('/certification\\.html'), {
    src: '/certification\\.html',
    methods: ['GET', 'HEAD'],
    dest: '/api/certification?legacy=1',
  });

  const lessonTemplate = fs.readFileSync(path.join(repoRoot, 'site', 'lesson.html'), 'utf8');
  const certificationTemplate = fs.readFileSync(path.join(repoRoot, 'site', 'certification.html'), 'utf8');
  const certificationsScript = fs.readFileSync(path.join(repoRoot, 'site', 'certifications.js'), 'utf8');
  assert.equal((lessonTemplate.match(/AIFS:LESSON-SEO:START/g) || []).length, 1);
  assert.equal((lessonTemplate.match(/AIFS:LESSON-FALLBACK:START/g) || []).length, 1);
  assert.equal((lessonTemplate.match(/AIFS:LESSON-HUBS:START/g) || []).length, 1);
  assert.equal((certificationTemplate.match(/AIFS:CERTIFICATION-SEO:START/g) || []).length, 1);
  assert.equal((certificationTemplate.match(/AIFS:CERTIFICATION-FALLBACK:START/g) || []).length, 1);
  assert.doesNotMatch(lessonTemplate, /lesson\.html\?path=/);
  assert.doesNotMatch(certificationsScript, /lesson\.html\?path=|certification\.html\?id=/);
  assert.match(certificationsScript, /aiengineeringfromscratch\.com\/certification\?id=/);
});

test('site runtime sources use canonical lesson and certification routes', function () {
  const repoRoot = path.join(__dirname, '..');
  [
    'site/index.html',
    'site/app.js',
    'site/header.js',
    'site/cmdpalette.js',
    'site/lesson.html',
    'site/catalog.html',
    'site/glossary.html',
    'site/roadmap.js',
    'site/certifications.html',
    'site/certifications.js',
    'site/learning-paths.html',
  ].forEach(function (relativePath) {
    const source = fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
    assert.doesNotMatch(source, /lesson\.html\?path=|certification\.html\?id=/, relativePath);
  });
});

test('GitHub source links use immutable preview revisions and main in production', function () {
  const build = require('../site/build.js');
  const names = [
    'VERCEL_ENV',
    'VERCEL_GIT_COMMIT_REF',
    'VERCEL_GIT_COMMIT_SHA',
    'VERCEL_GIT_REPO_OWNER',
    'VERCEL_GIT_REPO_SLUG',
  ];
  const previous = Object.fromEntries(names.map(function (name) { return [name, process.env[name]]; }));

  try {
    process.env.VERCEL_ENV = 'preview';
    process.env.VERCEL_GIT_COMMIT_REF = 'feat/source-links';
    process.env.VERCEL_GIT_COMMIT_SHA = '0123456789abcdef0123456789abcdef01234567';
    process.env.VERCEL_GIT_REPO_OWNER = 'preview-owner';
    process.env.VERCEL_GIT_REPO_SLUG = 'preview-repo';
    assert.equal(
      build.githubSourceUrl('phases/14-agent-engineering/47-outcomes-before-output'),
      'https://github.com/preview-owner/preview-repo/tree/0123456789abcdef0123456789abcdef01234567/phases/14-agent-engineering/47-outcomes-before-output'
    );

    process.env.VERCEL_GIT_COMMIT_SHA = '';
    assert.equal(
      build.githubSourceUrl('phases/14-agent-engineering/47-outcomes-before-output'),
      'https://github.com/preview-owner/preview-repo/tree/feat/source-links/phases/14-agent-engineering/47-outcomes-before-output'
    );
    process.env.VERCEL_GIT_COMMIT_REF = 'feat/source+links';
    assert.equal(
      build.githubSourceUrl('phases/14-agent-engineering/47-outcomes-before-output'),
      'https://github.com/preview-owner/preview-repo/tree/feat/source%2Blinks/phases/14-agent-engineering/47-outcomes-before-output'
    );

    process.env.VERCEL_ENV = 'production';
    assert.equal(
      build.githubSourceUrl('certifications/claude/tracks/example.json', 'blob'),
      'https://github.com/preview-owner/preview-repo/blob/main/certifications/claude/tracks/example.json'
    );

    delete process.env.VERCEL_ENV;
    process.env.VERCEL_GIT_COMMIT_REF = 'local-unpushed-branch';
    assert.equal(
      build.githubSourceUrl('phases/01-math/01-vectors'),
      'https://github.com/preview-owner/preview-repo/tree/main/phases/01-math/01-vectors'
    );
  } finally {
    names.forEach(function (name) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test('server and browser source links honor generated repository identity', function () {
  const assets = makeAssets();
  assets.lesson.manifest.lessons['phases/01-math/01-vectors'].sourceUrl =
    'https://github.com/preview-owner/preview-repo/tree/0123456789abcdef/phases/01-math/01-vectors';
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const response = invoke(handler, {
    method: 'GET',
    url: '/learn/math/vectors',
  });
  assert.equal(response.statusCode, 200);
  assert.match(response.body, /https:\/\/github\.com\/preview-owner\/preview-repo\/tree\/0123456789abcdef/);

  const repoRoot = path.join(__dirname, '..');
  const buildMeta = fs.readFileSync(path.join(repoRoot, 'site', 'build-meta.js'), 'utf8');
  const contentSource = fs.readFileSync(path.join(repoRoot, 'site', 'content-source.js'), 'utf8');
  const lessonTemplate = fs.readFileSync(path.join(repoRoot, 'site', 'lesson.html'), 'utf8');
  assert.match(buildMeta, /__AIFS_SOURCE/);
  assert.match(contentSource, /__AIFS_SOURCE/);
  assert.match(lessonTemplate, /SOURCE_OWNER/);
  assert.doesNotMatch(lessonTemplate, /api\.github\.com\/repos\/rohitg00\/ai-engineering-from-scratch\/contents/);
});

const HINDI = [
  '# पर्सेप्ट्रोन',
  '',
  '> पर्सेप्ट्रॉन तंत्रिका नेटवर्क का परमाणु है। इसे खोलें और आपको भार, एक पूर्वाग्रह और एक निर्णय मिलता है।',
  '',
  '## अवधारणा',
  '',
  'एक न्यूरॉन एक निर्णय लेता है। भार और पूर्वाग्रह मिलकर एक रेखा बनाते हैं जो इनपुट को दो भागों में बांटती है।',
  '',
  '```python',
  'class Perceptron:',
  '    pass',
  '```',
  '',
].join('\n');
const ARABIC = '# البيرسبترون\n\n> البيرسبترون هو ذرة الشبكات العصبية.\n\n## المفهوم\n\nخلية عصبية واحدة تتخذ قرارا واحدا.\n';

function withTranslations(list) {
  const assets = lessonApi.loadProductionAssets();
  const entry = Object.assign({}, assets.manifest.lessons[PERCEPTRON], { translations: list });
  const lessons = Object.assign({}, assets.manifest.lessons, { [PERCEPTRON]: entry });
  return Object.assign({}, assets, { manifest: Object.assign({}, assets.manifest, { lessons }) });
}

function alternateLinks(html) {
  return Array.from(html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g), function (match) {
    return [match[1], match[2].replace(/&amp;/g, '&')];
  });
}

const PERCEPTRON_URL = 'https://aiengineeringfromscratch.com' + PERCEPTRON_CLEAN;

test('a lesson date is stated on the English page and left off its translation', async function () {
  const assets = withTranslations(['hi']);
  assets.manifest.lessons[PERCEPTRON].dateModified = '2026-11-09';
  const handler = lessonApi.createHandler({
    loadAssets: function () { return assets; },
    readTranslation: function () { return Promise.resolve(HINDI); },
  });
  const resource = function (response) {
    assert.equal(response.statusCode, 200);
    return JSON.parse(response.body.match(/<script type="application\/ld\+json" id="lessonJsonLd">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  };
  const english = resource(await invokeAsync(handler, { method: 'GET', url: PERCEPTRON_CLEAN }));
  assert.equal(english.inLanguage, 'en');
  assert.equal(english.dateModified, '2026-11-09');
  const hindi = resource(await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=hi` }));
  assert.equal(hindi.inLanguage, 'hi');
  assert.equal('dateModified' in hindi, false);
});

test('unreviewed translated lesson pages render with a self canonical, noindex, lang, and dir, and stay out of hreflang', async function () {
  const reads = [];
  const handler = lessonApi.createHandler({
    loadAssets: function () { return withTranslations(['hi', 'ar']); },
    readTranslation: function (lang, lessonPath) {
      reads.push(`${lang}:${lessonPath}`);
      return Promise.resolve(lang === 'ar' ? ARABIC : HINDI);
    },
  });
  const hindi = await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=hi` });
  assert.equal(hindi.statusCode, 200);
  assert.match(hindi.body, /<html lang="hi" dir="ltr" data-theme="light">/);
  assert.match(hindi.body, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/learn\/deep-learning-core\/the-perceptron\?lang=hi">/);
  assert.match(hindi.body, /<meta property="og:url" content="[^"]+\?lang=hi">/);
  assert.match(hindi.body, /<meta property="og:locale" content="hi_IN">/);
  assert.match(hindi.body, /<title>पर्सेप्ट्रोन \| AI Engineering from Scratch<\/title>/);
  assert.match(hindi.body, /<meta name="description" content="पर्सेप्ट्रोन: पर्सेप्ट्रॉन तंत्रिका नेटवर्क का परमाणु है।/);
  assert.equal((hindi.body.match(/<link rel="canonical"/g) || []).length, 1);
  assert.equal((hindi.body.match(/<meta name="robots" content="noindex">/g) || []).length, 1);
  assert.deepEqual(alternateLinks(hindi.body), [
    ['en', PERCEPTRON_URL],
    ['x-default', PERCEPTRON_URL],
  ]);
  const jsonLd = JSON.parse(hindi.body.match(/<script type="application\/ld\+json" id="lessonJsonLd">([\s\S]*?)<\/script>/)[1]);
  assert.equal(jsonLd['@graph'][0].inLanguage, 'hi');
  assert.equal(jsonLd['@graph'][0].translationOfWork.url, PERCEPTRON_URL);
  const region = fallbackRegion(hindi.body);
  assert.equal((region.match(/<h1(?:\s|>)/g) || []).length, 1);
  assert.match(region, /<h1>पर्सेप्ट्रोन<\/h1>/);
  assert.match(region, /<h2 id="[^"]*" class="">अवधारणा<\/h2>/);
  assert.match(region, /<a href="\/learn\/deep-learning-core\/the-perceptron\?lang=hi" hreflang="hi" lang="hi" aria-current="page">हिन्दी<\/a>/);
  assert.match(region, /<a href="\/learn\/deep-learning-core\/the-perceptron" hreflang="en" lang="en">English<\/a>/);
  assert.doesNotMatch(region, /XOR was unsolvable/);
  assert.deepEqual(JSON.parse(embeddedMarkdown(hindi.body)), { path: PERCEPTRON, lang: 'hi', markdown: HINDI });
  assert.equal(hindi.headers['cache-control'], 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
  assert.equal(hindi.headers['content-language'], 'hi');
  assert.equal(hindi.headers.vary, 'Accept, Accept-Encoding');

  const arabic = await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=ar` });
  assert.match(arabic.body, /<html lang="ar" dir="rtl" data-theme="light">/);
  assert.match(arabic.body, /<meta property="og:locale" content="ar_AR">/);
  assert.match(arabic.body, /<meta name="robots" content="noindex">/);
  assert.match(fallbackRegion(arabic.body), /<h1>البيرسبترون<\/h1>/);
  assert.deepEqual(reads, [`hi:${PERCEPTRON}`, `ar:${PERCEPTRON}`]);

  const english = await invokeAsync(handler, { method: 'GET', url: PERCEPTRON_CLEAN });
  assert.equal(english.statusCode, 200);
  assert.match(english.body, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/learn\/deep-learning-core\/the-perceptron">/);
  assert.doesNotMatch(english.body, /<meta name="robots"/);
  assert.deepEqual(alternateLinks(english.body), [['en', PERCEPTRON_URL], ['x-default', PERCEPTRON_URL]]);
  assert.doesNotMatch(fallbackRegion(english.body), /class="lesson-languages"|\?lang=/);
});

test('translated lesson URLs fall back to the English page and canonical', async function () {
  const english = lessonApi.loadProductionAssets().readMarkdown(PERCEPTRON);
  for (const reader of [
    function () { return Promise.resolve(null); },
    function () { return Promise.resolve(english); },
    function () { return Promise.reject(new Error('network')); },
  ]) {
    const handler = lessonApi.createHandler({ loadAssets: function () { return withTranslations(['hi']); }, readTranslation: reader });
    const response = await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=hi` });
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /<html lang="en" data-theme="light">/);
    assert.ok(response.body.includes(`<link rel="canonical" href="${PERCEPTRON_URL}">`));
    assert.equal(response.headers['cache-control'], 'public, max-age=0, s-maxage=300, must-revalidate');
    assert.equal(response.headers['content-language'], 'en');
    assert.equal(JSON.parse(embeddedMarkdown(response.body)).lang, 'en');
    assert.match(fallbackRegion(response.body), /XOR was unsolvable/);
  }

  const reads = [];
  const uncovered = lessonApi.createHandler({
    loadAssets: function () { return withTranslations(['hi']); },
    readTranslation: function (lang) { reads.push(lang); return Promise.resolve(HINDI); },
  });
  const french = await invokeAsync(uncovered, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=fr` });
  assert.equal(french.statusCode, 200);
  assert.deepEqual(reads, []);
  assert.match(french.body, /<html lang="en" data-theme="light">/);
  assert.equal(french.headers['cache-control'], 'public, max-age=0, s-maxage=86400, must-revalidate');
});

test('lesson URLs return Markdown when Accept prefers text/markdown', async function () {
  const english = lessonApi.loadProductionAssets().readMarkdown(PERCEPTRON);
  const handler = lessonApi.createHandler({
    loadAssets: function () { return withTranslations(['hi']); },
    readTranslation: function () { return Promise.resolve(HINDI); },
  });
  const url = PERCEPTRON_CLEAN;
  const markdown = invoke(handler, { method: 'GET', url, headers: { accept: 'text/markdown, text/html;q=0.8' } });
  assert.equal(markdown.statusCode, 200);
  assert.equal(markdown.headers['content-type'], 'text/markdown; charset=utf-8');
  assert.equal(markdown.headers.vary, 'Accept, Accept-Encoding');
  assert.equal(markdown.headers['x-robots-tag'], undefined);
  const served = markdown.body.split('\n');
  assert.equal(served[0], english.split('\n')[0]);
  assert.match(served[2], /^> For AI agents: the index of this site is \[\/llms\.txt\]/);
  assert.equal(served[4], 'Phase 03: Deep Learning Core  ');
  assert.equal(served[5], 'Canonical page: ' + PERCEPTRON_URL);
  assert.equal(served.slice(0, 2).concat(served.slice(7)).join('\n'), english);
  assert.ok(markdown.body.indexOf('/llms.txt') / markdown.body.length < 0.1);
  const suffix = invoke(handler, { method: 'GET', url: url + '.md', headers: { accept: '*/*' } });
  assert.equal(suffix.statusCode, 200);
  assert.equal(suffix.headers['content-type'], 'text/markdown; charset=utf-8');
  assert.equal(suffix.headers['x-robots-tag'], 'noindex');
  assert.equal(suffix.headers.link, '<' + PERCEPTRON_URL + '>; rel="alternate"; type="text/html"');
  assert.equal(suffix.body, markdown.body);

  const translated = await invokeAsync(handler, { method: 'GET', url: url + '?lang=hi', headers: { accept: 'text/markdown' } });
  assert.equal(translated.headers['content-type'], 'text/markdown; charset=utf-8');
  assert.equal(translated.headers['content-language'], 'hi');
  const hindi = translated.body.split('\n');
  assert.equal(hindi[5], 'Canonical page: ' + PERCEPTRON_URL + '?lang=hi');
  assert.equal(hindi.slice(0, 2).concat(hindi.slice(7)).join('\n'), HINDI);

  const html = invoke(handler, { method: 'GET', url, headers: { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' } });
  assert.match(html.headers['content-type'], /^text\/html/);
});

test('hreflang alternates appear only on course lessons, never on English-only pages', function () {
  const assets = makeAssets();
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const course = invoke(handler, { method: 'GET', url: '/learn/math/vectors' });
  assert.deepEqual(alternateLinks(course.body).map(function (link) { return link[0]; }), ['en', 'x-default']);
  assert.doesNotMatch(course.body, /class="lesson-languages"/);
  const certification = invoke(handler, { method: 'GET', query: { path: 'certifications/claude/lessons/01-models' } });
  assert.deepEqual(alternateLinks(certification.body), []);
  assert.match(certification.body, /<meta property="og:locale" content="en_US">/);
  for (const name of fs.readdirSync(path.join(ROOT, 'site')).filter(function (file) { return file.endsWith('.html'); })) {
    assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'site', name), 'utf8'), /<link[^>]+hreflang=/, name);
  }
});

test('translation reader builds allowlisted URLs, caps size, and caches results', async function () {
  assert.equal(translations.translationUrl('hi', PERCEPTRON), `${translations.TRANSLATION_SOURCE}/hi/${PERCEPTRON}/docs/hi.md`);
  for (const [lang, lessonPath] of [['de', PERCEPTRON], ['../hi', PERCEPTRON], ['hi', `${PERCEPTRON}/../../x`], ['hi', 'certifications/claude/lessons/01-models'], ['hi', 'phases/03-a/b?x=1'], ['hi', 'https://example.com/x'], [['hi'], PERCEPTRON]]) {
    assert.throws(function () { translations.translationUrl(lang, lessonPath); }, /invalid-translation-request/);
  }

  let time = 0;
  const calls = [];
  function reader(body, options) {
    return translations.createTranslationReader(Object.assign({
      now: function () { return time; },
      fetchImpl: function (url, init) {
        calls.push({ url, init });
        return Promise.resolve(typeof body === 'function' ? body() : new Response(body, { status: 200 }));
      },
    }, options));
  }
  const read = reader(HINDI);
  assert.equal(await read('hi', PERCEPTRON), HINDI);
  assert.equal(await read('hi', PERCEPTRON), HINDI);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, translations.translationUrl('hi', PERCEPTRON));
  assert.equal(calls[0].init.redirect, 'error');
  assert.ok(calls[0].init.signal instanceof AbortSignal);

  assert.equal(await reader('# ' + 'x'.repeat(100), { maxBytes: 20 })('hi', PERCEPTRON), null);
  assert.equal(await reader(function () { return new Response(HINDI, { headers: { 'content-length': '999999' } }); }, { maxBytes: 1000 })('hi', PERCEPTRON), null);
  assert.equal(await reader('no heading here')('hi', PERCEPTRON), null);
  calls.length = 0;
  const missing = reader(function () { return new Response('', { status: 404 }); });
  assert.equal(await missing('ar', PERCEPTRON), null);
  assert.equal(await missing('ar', PERCEPTRON), null);
  assert.equal(calls.length, 1);
  time += 61 * 1000;
  assert.equal(await missing('ar', PERCEPTRON), null);
  assert.equal(calls.length, 2);
  const failing = translations.createTranslationReader({ fetchImpl: function () { return Promise.reject(new Error('timeout')); } });
  assert.equal(await failing('hi', PERCEPTRON), null);

  let healthy = true;
  const flaky = translations.createTranslationReader({
    now: function () { return time; },
    fetchImpl: function () { return Promise.resolve(healthy ? new Response(HINDI) : new Response('', { status: 502 })); },
  });
  assert.equal(await flaky('hi', PERCEPTRON), HINDI);
  healthy = false;
  time += 11 * 60 * 1000;
  assert.equal(await flaky('hi', PERCEPTRON), HINDI, 'keeps the last good translation when a refresh fails');
  assert.equal(translations.translationSourceUrl('hi', PERCEPTRON), `https://github.com/rohitg00/ai-engineering-from-scratch/blob/translations/i18n/hi/${PERCEPTRON}/docs/hi.md`);
  assert.equal(translations.lessonUrl(PERCEPTRON, 'pt-BR'), PERCEPTRON_URL + '?lang=pt-BR');
  assert.equal(translations.lessonUrl('certifications/claude/lessons/01-models', 'pt-BR'), 'https://aiengineeringfromscratch.com/lesson?path=certifications%2Fclaude%2Flessons%2F01-models&lang=pt-BR');
  assert.equal(translations.lessonUrl(PERCEPTRON, 'en'), PERCEPTRON_URL);
});

test('translation coverage comes from translation records and never fails the build', async function (t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-coverage-'));
  t.after(function () { fs.rmSync(root, { recursive: true, force: true }); });
  const attempts = {};
  const coverage = await collectCoverage({
    languages: ['hi', 'ar', 'es'],
    phases: ['01-a', '02-b'],
    fetchImpl: function (url) {
      attempts[url] = (attempts[url] || 0) + 1;
      if (url.endsWith('/ar/.cache/02-b.json')) return Promise.reject(new Error('fetch failed'));
      if (url.endsWith('/hi/.cache/02-b.json') && attempts[url] === 1) return Promise.resolve(new Response('', { status: 503 }));
      if (url.includes('/es/')) return Promise.resolve(new Response('', { status: 404 }));
      if (url.endsWith('/.cache/01-a.json')) {
        return Promise.resolve(Response.json({
          'phases/01-a/01-x/docs/en.md': 'hash',
          'phases/01-a/02-y/docs/en.md': 'hash',
          'phases/02-b/09-z/docs/en.md': 'listed in the wrong phase file',
          '../escape/docs/en.md': 'hash',
        }));
      }
      return Promise.resolve(Response.json({ 'phases/02-b/01-w/docs/en.md': 'hash' }));
    },
  });
  assert.deepEqual(coverage.languages, {
    hi: ['phases/01-a/01-x', 'phases/01-a/02-y', 'phases/02-b/01-w'],
    ar: ['phases/01-a/01-x', 'phases/01-a/02-y'],
  });
  assert.deepEqual(Object.keys(coverage.unavailable), ['ar']);
  assert.match(coverage.unavailable.ar, /fetch failed/);
  assert.equal(attempts[`${translations.TRANSLATION_SOURCE}/hi/.cache/02-b.json`], 2);
  assert.equal(attempts[`${translations.TRANSLATION_SOURCE}/ar/.cache/02-b.json`], 2);

  const manifest = { lessons: {
    'phases/01-a/01-x': { path: 'phases/01-a/01-x', context: { kind: 'course' } },
    'phases/01-a/02-y': { path: 'phases/01-a/02-y', context: { kind: 'course' } },
    'certifications/c/lessons/01-z': { path: 'certifications/c/lessons/01-z', context: { kind: 'certification' } },
  } };
  build.annotateTranslations(manifest, { hi: ['phases/01-a/01-x'], ar: ['phases/01-a/01-x'], de: ['phases/01-a/01-x'], fr: 'not a list' });
  assert.deepEqual(manifest.lessons['phases/01-a/01-x'].translations, ['hi', 'ar']);
  assert.deepEqual(manifest.lessons['phases/01-a/02-y'].translations, []);
  assert.equal(manifest.lessons['certifications/c/lessons/01-z'].translations, undefined);

  const site = path.join(root, 'site');
  fs.mkdirSync(site);
  fs.writeFileSync(path.join(site, 'sitemap-lessons-fa.xml'), 'stale');
  assert.deepEqual(build.writeLanguageSitemaps(manifest, site), []);
  assert.equal(fs.existsSync(path.join(site, 'sitemap-lessons-fa.xml')), false);
  const index = fs.readFileSync(path.join(site, 'sitemap-index.xml'), 'utf8');
  assert.deepEqual(Array.from(index.matchAll(/<loc>([^<]+)<\/loc>/g), function (match) { return match[1]; }), [
    'https://aiengineeringfromscratch.com/sitemap.xml',
  ]);
  assert.equal(build.translationLlms(manifest), '');

  build.annotateTranslations(manifest, {});
  assert.deepEqual(build.writeLanguageSitemaps(manifest, site), []);
  assert.deepEqual(fs.readdirSync(site).sort(), ['sitemap-index.xml']);
  assert.match(fs.readFileSync(path.join(site, 'sitemap-index.xml'), 'utf8'), /sitemap\.xml<\/loc>\n  <\/sitemap>\n<\/sitemapindex>/);
  assert.equal(build.translationLlms(manifest), '');
});

test('translation coverage check fails when records, published files, or the build disagree', function () {
  const set = function (list) { return new Set(list); };
  assert.deepEqual(compareCoverage({ hi: set(['phases/01-a/01-x']) }, { hi: set(['phases/01-a/01-x']) }), []);
  const problems = compareCoverage({ hi: set(['phases/01-a/01-x']) }, { hi: set(['phases/01-a/02-y']) });
  assert.equal(problems.length, 2);
  assert.match(problems[0], /recorded as translated but its docs\/hi\.md is missing/);
  assert.match(problems[1], /no translation record/);
  assert.deepEqual(compareBuildCoverage({ hi: set(['phases/01-a/01-x']) }, { languages: { hi: ['phases/01-a/01-x'] } }), []);
  assert.match(compareBuildCoverage({ hi: set(['phases/01-a/01-x']) }, { languages: {} })[0], /hi: build coverage lists 0 lessons/);
});

test('llms.txt leaves out unreviewed translations and the API docs state the translation languages and URL pattern', function () {
  const manifest = { lessons: { [PERCEPTRON]: { path: PERCEPTRON, context: { kind: 'course' }, translations: ['hi', 'ar'] } } };
  assert.equal(build.translationLlms(manifest), '');
  const docs = fs.readFileSync(path.join(ROOT, 'site', 'developer.md'), 'utf8');
  const listed = docs.match(/besides English: ([^.]+)\./)[1].replace(/\s+/g, ' ').replace(', and ', ', ').split(', ');
  assert.deepEqual(listed, translations.TRANSLATION_LANGUAGES);
  const html = fs.readFileSync(path.join(ROOT, 'site', 'developer.html'), 'utf8');
  assert.deepEqual(html.match(/also published in ([^.]+) at/)[1].replace(', and ', ', ').split(', '), translations.TRANSLATION_LANGUAGES);
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'openapi.json'), 'utf8'));
  for (const route of ['/learn/{phase}/{lesson}', '/lesson', '/api/v1/resource']) {
    const lang = spec.paths[route].get.parameters.find(function (parameter) { return parameter.name === 'lang'; });
    assert.deepEqual(lang.schema.enum, ['en'].concat(translations.TRANSLATION_LANGUAGES), route);
  }
  assert.match(docs, /`\/learn\/<phase>\/<lesson>\?lang=<code>`/);
  assert.doesNotMatch(docs, /\/lesson\?path=<lesson path>/);
  const robots = fs.readFileSync(path.join(ROOT, 'site', 'robots.txt'), 'utf8');
  assert.match(robots, /^Sitemap: https:\/\/aiengineeringfromscratch\.com\/sitemap-index\.xml$/m);
});

test('a reviewed language gets hreflang, a lesson sitemap and an llms.txt entry while index false languages stay noindex', async function (t) {
  const registry = require('../languages.json');
  const reviewed = registry.languages.find(function (language) { return language.code === 'hi'; });
  const fresh = ['../lib/lesson-translations', '../api/lesson', '../site/build.js'].map(function (name) { return require.resolve(name); });
  const reload = function () { for (const file of fresh) delete require.cache[file]; };
  assert.equal(reviewed.index, false);
  delete reviewed.index;
  reload();
  t.after(function () { reviewed.index = false; reload(); });
  assert.equal(require('../lib/lesson-translations').isIndexedLanguage('ar'), false);
  assert.equal(require('../lib/lesson-translations').isIndexedLanguage('hi'), true);

  const handler = require('../api/lesson').createHandler({
    loadAssets: function () { return withTranslations(['hi', 'ar']); },
    readTranslation: function (lang) { return Promise.resolve(lang === 'ar' ? ARABIC : HINDI); },
  });
  const alternates = [['en', PERCEPTRON_URL], ['x-default', PERCEPTRON_URL], ['hi', PERCEPTRON_URL + '?lang=hi']];
  const english = await invokeAsync(handler, { method: 'GET', url: PERCEPTRON_CLEAN });
  assert.deepEqual(alternateLinks(english.body), alternates);
  assert.doesNotMatch(english.body, /<meta name="robots"/);
  assert.match(fallbackRegion(english.body), /<a href="\/learn\/deep-learning-core\/the-perceptron\?lang=hi" hreflang="hi" lang="hi">हिन्दी<\/a>/);
  assert.doesNotMatch(fallbackRegion(english.body), /\?lang=ar/);
  const hindi = await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=hi` });
  assert.deepEqual(alternateLinks(hindi.body), alternates);
  assert.doesNotMatch(hindi.body, /<meta name="robots"/);
  const arabicPage = await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=ar` });
  assert.equal(arabicPage.statusCode, 200);
  assert.match(arabicPage.body, /<html lang="ar" dir="rtl"/);
  assert.match(arabicPage.body, /<meta name="robots" content="noindex">/);
  assert.match(arabicPage.body, /<link rel="canonical" href="https:\/\/aiengineeringfromscratch\.com\/learn\/deep-learning-core\/the-perceptron\?lang=ar">/);
  assert.deepEqual(alternateLinks(arabicPage.body), alternates);
  assert.match(fallbackRegion(arabicPage.body), /<h1>البيرسبترون<\/h1>/);
  assert.match(fallbackRegion(arabicPage.body), /<a href="\/learn\/deep-learning-core\/the-perceptron" hreflang="en" lang="en">English<\/a>/);

  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-unindexed-'));
  t.after(function () { fs.rmSync(site, { recursive: true, force: true }); });
  const isolatedBuild = require('../site/build.js');
  const manifest = { lessons: { 'phases/01-a/01-x': { path: 'phases/01-a/01-x', context: { kind: 'course' } } } };
  isolatedBuild.annotateTranslations(manifest, { hi: ['phases/01-a/01-x'], ar: ['phases/01-a/01-x'] });
  assert.deepEqual(manifest.lessons['phases/01-a/01-x'].translations, ['hi', 'ar']);
  assert.deepEqual(isolatedBuild.writeLanguageSitemaps(manifest, site), ['sitemap-lessons-hi.xml']);
  assert.match(fs.readFileSync(path.join(site, 'sitemap-lessons-hi.xml'), 'utf8'), /<loc>https:\/\/aiengineeringfromscratch\.com\/learn\/a\/x\?lang=hi<\/loc>/);
  assert.deepEqual(Array.from(fs.readFileSync(path.join(site, 'sitemap-index.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g), function (match) { return match[1]; }), [
    'https://aiengineeringfromscratch.com/sitemap.xml',
    'https://aiengineeringfromscratch.com/sitemap-lessons-hi.xml',
  ]);
  const section = isolatedBuild.translationLlms(manifest);
  assert.match(section, /in 1 languages: hi \(हिन्दी, 1 lessons\)\./);
  assert.match(section, /\/learn\/<phase>\/<lesson>\?lang=<code>/);
  assert.doesNotMatch(section, /\/lesson\?path=/);
  assert.match(section, /\/api\/v1\/resource\?path=<lesson path>&lang=<code>/);
  assert.match(section, /translations\/i18n\/<code>\/<lesson path>\/docs\/<code>\.md/);
});

function metaTags(html) {
  const tags = {};
  for (const match of html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"\s*\/?>/g)) {
    if (!(match[1] in tags)) tags[match[1]] = match[2].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  }
  return tags;
}

function cardRequest(handler, url, method = 'GET', query) {
  const response = { statusCode: 200, headers: {}, body: undefined };
  const res = {
    setHeader(name, value) { response.headers[String(name).toLowerCase()] = String(value); },
    end(body) { response.body = body; },
  };
  Object.defineProperty(res, 'statusCode', {
    get() { return response.statusCode; },
    set(value) { response.statusCode = value; },
  });
  handler({ method, url, query }, res);
  return response;
}

function cardFixture() {
  const assets = makeAssets();
  const vectors = Object.assign({}, assets.lesson.manifest.lessons['phases/01-math/01-vectors'], { translations: ['hi'] });
  return {
    'lesson-seo.json': { lessons: Object.assign({}, assets.lesson.manifest.lessons, { 'phases/01-math/01-vectors': vectors }) },
    'certification-seo.json': assets.certification.manifest,
    'og-cards.json': { version: 1, cards: { 'page/about': ogCards.pageCard('about', {}) } },
  };
}

function withoutOrigin(url) {
  return url.slice(ogCards.ORIGIN.length);
}

test('social card route renders known cards only at their versioned URL', function () {
  const manifests = cardFixture();
  const rendered = [];
  const handler = ogApi.createHandler({
    manifest: function (name) { return manifests[name]; },
    render: function (spec) { rendered.push(spec.title); return Buffer.from(`png:${spec.title}`); },
  });
  const vectors = manifests['lesson-seo.json'].lessons['phases/01-math/01-vectors'];
  const lesson = ogCards.cardPath('lesson', vectors.path, ogCards.lessonCard(vectors));
  assert.match(lesson, /^\/og\/lesson\/phases\/01-math\/01-vectors\.png\?v=[0-9a-f]{12}$/);
  const response = cardRequest(handler, lesson);
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers['content-type'], 'image/png');
  assert.equal(response.headers['cache-control'], 'public, max-age=31536000, s-maxage=31536000, immutable');
  assert.equal(String(response.body), 'png:Vectors & <Matrices>');
  const head = cardRequest(handler, lesson, 'HEAD');
  assert.equal(head.statusCode, 200);
  assert.equal(head.body, undefined);
  assert.equal(head.headers['content-length'], response.headers['content-length']);

  const hindi = ogCards.cardPath('lesson', vectors.path, ogCards.lessonCard(vectors, 'hi'), 'hi');
  assert.match(hindi, /\?lang=hi&v=[0-9a-f]{12}$/);
  assert.notEqual(hindi.split('v=')[1], lesson.split('v=')[1]);
  assert.equal(cardRequest(handler, hindi).statusCode, 200);

  const track = manifests['certification-seo.json'].tracks['claude-example'];
  const trackUrl = ogCards.cardPath('track', 'claude-example', ogCards.trackCard(track));
  assert.equal(cardRequest(handler, trackUrl).statusCode, 200);
  const about = ogCards.cardPath('page', 'about', manifests['og-cards.json'].cards['page/about']);
  const routed = cardRequest(handler, `/api/og?type=page&id=about&v=${about.split('v=')[1]}`, 'GET', { type: 'page', id: 'about', v: about.split('v=')[1] });
  assert.equal(routed.statusCode, 200);
  assert.deepEqual(rendered, ['Vectors & <Matrices>', 'Vectors & <Matrices>', 'Example Architecture Track', 'About this curriculum']);

  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const route = config.routes.find(function (rule) { return rule.dest === '/api/og?type=$1&id=$2'; });
  const pattern = new RegExp(`^${route.src}$`);
  assert.deepEqual(pattern.exec('/og/lesson/phases/01-math/01-vectors.png').slice(1), ['lesson', 'phases/01-math/01-vectors']);
  assert.equal(pattern.test('/og/lesson/../secret.png'), false);
  assert.deepEqual(route.methods, ['GET', 'HEAD']);
  for (const name of ['api/og.js', 'api/lesson.js', 'api/certification.js']) {
    assert.match(config.functions[name].includeFiles, /lib\/og-render\.js,lib\/og-fonts\/\*\.json/, name);
  }
  assert.match(config.functions['api/og.js'].includeFiles, /site\/og-cards\.json/);
});

test('social card route redirects stale URLs and refuses unknown or forged input', function () {
  const manifests = cardFixture();
  const rendered = [];
  const handler = ogApi.createHandler({
    manifest: function (name) { return manifests[name]; },
    render: function (spec) { rendered.push(spec.title); return Buffer.from('png'); },
  });
  const about = ogCards.cardPath('page', 'about', manifests['og-cards.json'].cards['page/about']);
  for (const stale of ['/og/page/about.png', '/og/page/about.png?v=0123456789ab', `${about}&title=Forged`, `${about.replace('?', '?lang=en&')}`]) {
    const response = cardRequest(handler, stale);
    assert.equal(response.statusCode, 307, stale);
    assert.equal(response.headers.location, about, stale);
    assert.equal(response.headers['cache-control'], 'public, max-age=0, s-maxage=300, must-revalidate');
  }
  for (const unknown of [
    '/og/page/missing.png', '/og/page/__proto__.png', '/og/page/constructor.png', '/og/evil/about.png',
    '/og/lesson/phases/01-math/99-missing.png', '/og/lesson/../../etc/passwd.png', '/og/track/missing.png',
    '/og/lesson/phases/01-math/01-vectors.png?lang=fr', '/og/lesson/phases/01-math/01-vectors.png?lang=%3Cscript%3E',
    '/og/page/about.png?lang=hi', '/og/project/about.png', '/og/page/ABOUT.png',
  ]) {
    const response = cardRequest(handler, unknown);
    assert.equal(response.statusCode, 404, unknown);
    assert.equal(response.headers['cache-control'], 'no-store', unknown);
    assert.equal(String(response.body), 'Card not found\n');
  }
  const post = cardRequest(handler, about, 'POST');
  assert.equal(post.statusCode, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
  assert.deepEqual(rendered, []);

  const broken = ogApi.createHandler({ manifest: function () { throw new Error('missing'); } });
  assert.equal(cardRequest(broken, about).statusCode, 500);
  const failing = ogApi.createHandler({ manifest: function (name) { return manifests[name]; }, render: function () { throw new Error('atlas'); } });
  assert.equal(cardRequest(failing, about).headers['cache-control'], 'no-store');
});

test('lesson and certification heads point at their own versioned cards', async function () {
  const assets = makeAssets();
  const lessons = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const english = metaTags(invoke(lessons, { method: 'GET', url: '/learn/math/vectors' }).body);
  assert.match(english['og:image'], /^https:\/\/aiengineeringfromscratch\.com\/og\/lesson\/phases\/01-math\/01-vectors\.png\?v=[0-9a-f]{12}$/);
  assert.equal(english['twitter:image'], english['og:image']);
  assert.equal(english['og:image:width'], '1200');
  assert.equal(english['og:image:height'], '630');
  assert.equal(english['og:image:alt'], 'Vectors & <Matrices> - AI Engineering from Scratch');
  assert.equal(english['twitter:card'], 'summary_large_image');

  const translated = lessonApi.createHandler({
    loadAssets: function () { return withTranslations(['hi']); },
    readTranslation: function () { return Promise.resolve(HINDI); },
  });
  const hindi = metaTags((await invokeAsync(translated, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=hi` })).body);
  assert.match(hindi['og:image'], /\/og\/lesson\/phases\/03-deep-learning-core\/01-the-perceptron\.png\?lang=hi&v=[0-9a-f]{12}$/);
  assert.equal(hindi['twitter:image'], hindi['og:image']);

  const tracks = certificationApi.createHandler({ loadAssets: function () { return assets.certification; } });
  const track = metaTags(invoke(tracks, { method: 'GET', url: '/certification?id=claude-example', query: { id: 'claude-example' } }).body);
  assert.match(track['og:image'], /^https:\/\/aiengineeringfromscratch\.com\/og\/track\/claude-example\.png\?v=[0-9a-f]{12}$/);
  assert.equal(track['twitter:image'], track['og:image']);
});

test('every page type in the sitemap carries full social card tags that resolve to its own card', function (t) {
  const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'og-cards.json'), 'utf8')).cards;
  const og = ogApi.createHandler({ render: function () { return Buffer.from('png'); } });
  const lessons = lessonApi.createHandler();
  const tracks = certificationApi.createHandler();
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-social-cards-'));
  t.after(function () { fs.rmSync(site, { recursive: true, force: true }); });
  manuals.writeWeb(manuals.loadAll().filter(function (manual) { return manual.status === 'ready'; }), site);
  const sitemap = fs.readFileSync(path.join(ROOT, 'site', 'sitemap.xml'), 'utf8');
  const seen = {};
  const lessonPathsByCleanPath = new Map(Object.keys(lessonApi.loadProductionAssets().manifest.lessons).filter(function (lessonPath) { return lessonCleanPath(lessonPath); }).map(function (lessonPath) { return [lessonCleanPath(lessonPath), lessonPath]; }));
  assert.doesNotMatch(sitemap, /\/lesson\?path=phases/);
  for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = new URL(match[1].replace(/&amp;/g, '&'));
    const name = url.pathname.slice(1).replace(/\.html$/, '') || 'index';
    let html;
    let card;
    if (name.startsWith('learn/')) {
      const lessonPath = lessonPathsByCleanPath.get(url.pathname);
      assert.ok(lessonPath, url.href);
      html = invoke(lessons, { method: 'GET', url: url.pathname + url.search }).body;
      assert.ok(html.includes(`<meta name="aifs-lesson-path" content="${lessonPath}">`), url.href);
      card = `lesson/${lessonPath}`;
    } else if (name === 'lesson') {
      assert.match(url.searchParams.get('path'), /^certifications\//, url.href);
      html = invoke(lessons, { method: 'GET', url: url.pathname + url.search }).body;
      card = `lesson/${url.searchParams.get('path')}`;
    } else if (name === 'certification') {
      html = invoke(tracks, { method: 'GET', url: url.pathname + url.search, query: { id: url.searchParams.get('id') } }).body;
      card = `track/${url.searchParams.get('id')}`;
    } else if (name.startsWith('manual')) {
      html = fs.readFileSync(path.join(site, `${name}.html`), 'utf8');
      card = name === 'manuals' ? 'page/manuals' : `manual/${name.slice('manual-'.length)}`;
    } else if (name.startsWith('projects/')) {
      html = fs.readFileSync(path.join(ROOT, 'site', 'hubs', 'project', `${name.slice('projects/'.length)}.html`), 'utf8');
      card = `project/${name.slice('projects/'.length)}`;
    } else {
      html = fs.readFileSync(path.join(ROOT, 'site', `${name}.html`), 'utf8');
      card = `page/${name === 'index' ? 'home' : name}`;
    }
    const tags = metaTags(ogCards.stampCards(html, cards));
    assert.equal(tags['og:image'], tags['twitter:image'], url.href);
    assert.ok(tags['og:image'].startsWith(`${ogCards.ORIGIN}/og/${card}.png?`), `${url.href} uses ${tags['og:image']}`);
    assert.equal(tags['og:image:width'], '1200', url.href);
    assert.equal(tags['og:image:height'], '630', url.href);
    assert.ok(tags['og:image:alt'], url.href);
    assert.equal(tags['twitter:card'], 'summary_large_image', url.href);
    assert.equal(cardRequest(og, withoutOrigin(tags['og:image'])).statusCode, 200, tags['og:image']);
    const type = card.split('/')[0];
    seen[type] = (seen[type] || 0) + 1;
  }
  for (const [file, type, dir] of [['sitemap-glossary.xml', 'term', 'glossary'], ['sitemap-phases.xml', 'phase', 'phase']]) {
    for (const match of fs.readFileSync(path.join(ROOT, 'site', file), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const slug = new URL(match[1]).pathname.split('/').pop();
      const tags = metaTags(ogCards.stampCards(fs.readFileSync(path.join(ROOT, 'site', 'hubs', dir, `${slug}.html`), 'utf8'), cards));
      assert.ok(tags['og:image'].startsWith(`${ogCards.ORIGIN}/og/${type}/${slug}.png?`), `${match[1]} uses ${tags['og:image']}`);
      assert.equal(tags['twitter:image'], tags['og:image'], match[1]);
      assert.equal(tags['twitter:card'], 'summary_large_image', match[1]);
      assert.equal(cardRequest(og, withoutOrigin(tags['og:image'])).statusCode, 200, tags['og:image']);
      seen[type] = (seen[type] || 0) + 1;
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), ['lesson', 'manual', 'page', 'phase', 'project', 'term', 'track']);
});

test('the home card counts and page labels come from the build inventory', function () {
  const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'site', 'og-cards.json'), 'utf8')).cards;
  const phases = build.parseReadme(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'), build.parseRoadmap(fs.readFileSync(path.join(ROOT, 'ROADMAP.md'), 'utf8')));
  const artifacts = build.discoverArtifacts();
  const lessons = phases.reduce(function (total, phase) { return total + phase.lessons.length; }, 0);
  const count = function (kind) { return artifacts.filter(function (artifact) { return artifact.kind === kind; }).length; };
  assert.deepEqual(cards['page/home'].stats, [`${lessons} lessons`, `${phases.length} phases`, `${count('skill')} skills`, `${count('prompt')} prompts`]);
  assert.equal(cards['page/catalog'].label, `Catalog · ${lessons} lessons`);
  const projects = buildProjectData().projects;
  assert.equal(cards['page/projects'].label, `Projects · ${projects.length} ready`);
  assert.deepEqual(Object.keys(cards).filter(function (key) { return key.startsWith('project/'); }).sort(), projects.map(function (project) { return `project/${project.id}`; }).sort());
});

const hubBuilder = require('../site/build-hubs.js');
const { phaseHubPath } = require('../lib/hub-routes');

let sourceHubs;
function hubsFromSource() {
  if (sourceHubs) return sourceHubs;
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const phases = build.parseReadme(readme, build.parseRoadmap(fs.readFileSync(path.join(ROOT, 'ROADMAP.md'), 'utf8')));
  const { lessonMinutes } = build.annotateLessonMeta(phases);
  const { lessonManifest } = build.buildSeoManifests(phases, build.parseCertifications(), build.parseLearningPaths(ROOT, phases));
  const glossary = build.parseGlossary(fs.readFileSync(path.join(ROOT, 'glossary', 'terms.md'), 'utf8'));
  const args = {
    phases,
    prerequisites: build.parseCurriculumPrereqs(readme, phases),
    glossary,
    categories: build.GLOSSARY_CATEGORY_ORDER,
    lessonManifest,
    minutes: lessonMinutes,
  };
  const hubs = hubBuilder.buildHubs(args);
  sourceHubs = { glossary, lessonManifest, hubs, args };
  return sourceHubs;
}

function decodeHtml(value) {
  return value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function textOf(html) {
  return decodeHtml(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

function hubGraph(html) {
  const blocks = Array.from(html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), function (match) { return JSON.parse(match[1]); });
  assert.equal(blocks.length, 1);
  return blocks[0]['@graph'];
}

function assertVisibleFaq(html, faq) {
  const headings = Array.from(html.matchAll(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/g), function (match) { return textOf(match[2]); });
  const paragraphs = Array.from(html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/g), function (match) { return textOf(match[1]); });
  assert.ok(faq.mainEntity.length >= 1);
  for (const question of faq.mainEntity) {
    assert.ok(headings.includes(question.name), 'FAQ question is not a visible heading: ' + question.name);
    assert.ok(paragraphs.includes(question.acceptedAnswer.text), 'FAQ answer is not visible text: ' + question.name);
  }
}

function assertHubLinksResolve(html, hubs, lessonManifest) {
  const pages = new Map([...hubs.termPages, ...hubs.phasePages].map(page => [page.href, page.html]));
  const anchors = new Set(hubs.termModels.filter(function (model) { return !model.page; }).map(function (model) { return model.slug; }));
  for (const match of html.matchAll(/href="(\/(?:glossary|phase|lesson)[^"#]*(?:#[^"]*)?)"/g)) {
    const href = decodeHtml(match[1]);
    let found;
    if ((found = /^(\/(?:glossary|phase)\/[a-z0-9-]+)(?:#([a-z0-9-]+))?$/.exec(href))) {
      const target = pages.get(found[1]);
      assert.ok(target, href);
      if (found[2]) assert.ok(target.includes(' id="' + found[2] + '"'), href);
    } else if ((found = /^\/glossary#([a-z0-9-]+)$/.exec(href))) assert.ok(anchors.has(found[1]), href);
    else if ((found = /^\/lesson\?path=([^&]+)$/.exec(href))) assert.ok(lessonManifest.lessons[decodeURIComponent(found[1])], href);
    else assert.match(href, /^\/glossary(?:\?category=[a-z0-9-]+)?$/, href);
  }
}

test('glossary term pages lead with the question, mirror visible FAQ text, and link only to real pages', function () {
  const { glossary, lessonManifest, hubs } = hubsFromSource();
  assert.equal(hubs.termPages.length + hubs.skipped.length, glossary.length);
  assert.ok(hubs.termPages.length >= 200, 'most glossary entries stand alone');
  for (const skipped of hubs.skipped) assert.ok(skipped.reason, skipped.term);
  const names = hubs.termPages.map(function (page) { return page.name; });
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.includes('adam-optimizer') && names.includes('rag-retrieval-augmented-generation'));
  const titles = new Set();
  const termData = JSON.parse(fs.readFileSync(path.join(ROOT, 'glossary', 'pages.json'), 'utf8'));
  const leadKey = function (text) { return text.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); };
  for (const page of hubs.termPages) {
    const canonical = 'https://aiengineeringfromscratch.com/glossary/' + page.name;
    const data = termData[page.name];
    const term = hubs.termModels.find(function (model) { return model.slug === page.name; }).term;
    const title = decodeHtml(page.html.match(/<title>([^<]+)<\/title>/)[1]);
    assert.ok(title.length <= 60 && !titles.has(title), title);
    titles.add(title);
    assert.equal(page.html.match(/<link rel="canonical" href="([^"]+)">/)[1], canonical);
    const description = decodeHtml(page.html.match(/<meta name="description" content="([^"]+)">/)[1]);
    assert.ok(description.length >= 40 && description.length <= 160, page.name + ': ' + description);
    assert.equal((page.html.match(/<h1[\s>]/g) || []).length, 1);
    const heading = textOf(page.html.match(/<h1>([\s\S]*?)<\/h1>/)[1]);
    assert.match(heading, /^What (?:is|are) .+\?$/);
    if (data) assert.equal(title, data.title);
    else assert.ok(title.startsWith(heading.replace(/^What (?:is|are) /, '').replace(/\?$/, '').replace(/\s*\([^)]*\)$/, '')), title);
    const lede = leadKey(textOf(page.html.match(/<\/h1><p class="hub-lede">([\s\S]*?)<\/p>/)[1])).replace(/^(?:an?|the) /, '');
    const names = [term.term, term.term.replace(/\s*\([^)]*\)/g, ''), (/\(([^)]+)\)/.exec(term.term) || [])[1]].concat(term.aliases).filter(Boolean).map(leadKey);
    assert.ok(names.some(function (name) { return lede.startsWith(name); }), page.name + ' does not open with the term: ' + lede.slice(0, 80));
    const graph = hubGraph(page.html);
    assert.deepEqual(graph.map(function (node) { return node['@type']; }), ['DefinedTerm', 'BreadcrumbList', 'FAQPage']);
    assert.equal(graph[0].url, canonical);
    assert.equal(graph[0].inDefinedTermSet.url, 'https://aiengineeringfromscratch.com/glossary');
    assert.deepEqual(graph[1].itemListElement.map(function (item) { return item.item; }), ['https://aiengineeringfromscratch.com/', 'https://aiengineeringfromscratch.com/glossary', canonical]);
    if (data) {
      assert.deepEqual(graph[2].mainEntity.map(function (item) { return item.name; }), data.faq.map(function (item) { return item.question; }));
      assert.match(page.html, /<h2 id="faq">Frequently asked questions<\/h2>/);
    } else {
      assert.equal(graph[2].mainEntity[0].name, heading);
      assert.doesNotMatch(page.html, /<h2 id="faq">/);
    }
    assertVisibleFaq(page.html, graph[2]);
    assertHubLinksResolve(page.html, hubs, lessonManifest);
    assert.match(page.html, /<base href="\/">/);
    assert.match(page.html, /<link rel="stylesheet" href="\/hubs\.css\?v=[0-9a-f]{16}">/);
    assert.match(page.html, /<script src="\/header\.js\?v=[0-9a-f]{16}" defer><\/script>/);
    assert.match(page.markdown, /^# What (?:is|are) .+\?\n\nCanonical page: https:\/\/aiengineeringfromscratch\.com\/glossary\//);
    assert.doesNotMatch(page.markdown, /<script|<!DOCTYPE/i);
  }
  const adamw = hubs.termPages.find(function (page) { return page.name === 'adamw'; });
  assert.match(adamw.html, /<title>AdamW: Meaning and Definition<\/title>/);
  assert.match(adamw.html, /href="\/glossary\/adam-optimizer">Adam \(Optimizer\)<\/a>/);
  const adam = hubs.termModels.find(function (model) { return model.slug === 'adam-optimizer'; });
  assert.ok(adam.related.some(function (model) { return model.slug === 'adamw'; }), 'related terms link both ways');

  const model = function (slug) { return hubs.termModels.find(function (item) { return item.slug === slug; }); };
  const covered = function (slug) { return model(slug).titled.concat(model(slug).mentioned).map(function (lesson) { return lesson.path; }); };
  assert.ok(covered('adamw').includes('phases/03-deep-learning-core/06-optimizers'), 'section headings count as matches');
  assert.match(adamw.html, /<p>Covered in <a href="\/phase\/deep-learning-core">Phase 03: Deep Learning Core<\/a>/);
  assert.doesNotMatch(adamw.html, /Taught in/);
  assert.match(hubs.termPages.find(function (page) { return page.name === 'agent'; }).html, /<p>Taught in <a href="\/phase\/agent-engineering">/);
  assert.ok(covered('weight').length > 0);
  assert.ok(!model('weight').titled.some(function (lesson) { return /Open-Weight/.test(lesson.title); }), 'hyphenated words do not match');
  assert.ok(!covered('exact-match-em').includes('phases/02-ml-fundamentals/07-unsupervised-learning'), 'names of two characters are skipped');
  assert.ok(!model('adam-optimizer').titled.some(function (lesson) { return /ZeRO Optimizer/.test(lesson.title); }), 'a qualifier that names another term is not a match');
  const unlinked = hubs.termModels.filter(function (item) { return item.page && !item.learn.length && !covered(item.slug).length; });
  assert.ok(unlinked.length < 61, unlinked.length + ' term pages link to no lesson');
});

test('glossary term pages show the formula, the comparisons, the reviewed FAQ and the entry date', function () {
  const { hubs, args } = hubsFromSource();
  const termData = JSON.parse(fs.readFileSync(path.join(ROOT, 'glossary', 'pages.json'), 'utf8'));
  for (const [slug, data] of Object.entries(termData)) {
    assert.ok(hubs.termPages.some(function (page) { return page.name === slug; }), slug);
    assert.ok(data.title.length <= 60, data.title);
    assert.ok(data.faq.length >= 4, slug);
    for (const item of data.faq) {
      const words = item.answer.split(/\s+/).length;
      assert.match(item.question, /\?$/);
      assert.ok(words >= 40 && words <= 60, slug + ': ' + words + ' words answer "' + item.question + '"');
    }
  }
  const sgd = hubs.termPages.find(function (page) { return page.name === 'stochastic-gradient-descent-sgd'; });
  assert.match(sgd.html, /<title>Stochastic Gradient Descent \(SGD\): Definition and Formula<\/title>/);
  assert.match(sgd.html, /<h2 id="in-practice">Example: Stochastic Gradient Descent \(SGD\) in practice<\/h2><p>The update is <code>w = w - lr \* g<\/code>/);
  assert.match(sgd.html, /<p class="hub-label">Formula<\/p><pre class="hub-code"><code>w = w - lr \* g\nv = momentum \* v \+ g<\/code><\/pre>/);
  assert.match(sgd.html, /<h2 id="compare-1">Gradient descent vs stochastic gradient descent<\/h2><p>Batch gradient descent computes/);
  assert.match(sgd.html, /<h2 id="compare-2">SGD vs Adam<\/h2><p>SGD applies one learning rate/);
  assert.match(sgd.html, /<h2 id="common-confusion">[^<]+<\/h2><p>In current practice, SGD usually means minibatch SGD/);
  assert.match(sgd.markdown, /\nFormula:\n\n```text\nw = w - lr \* g\nv = momentum \* v \+ g\n```\n/);
  assert.match(sgd.markdown, /\n## Frequently asked questions\n\n### What is stochastic gradient descent\?\n/);
  assert.doesNotMatch(sgd.html, /Last updated|"WebPage"/);
  const adamw = hubs.termPages.find(function (page) { return page.name === 'adamw'; });
  assert.doesNotMatch(adamw.html, /id="compared-with"/);
  assert.doesNotMatch(adamw.markdown, /## Compared with/);
  const compared = hubBuilder.buildHubs({ ...args, comparisons: { adamw: [
    { href: '/compare/adam-vs-adamw', title: 'Adam vs AdamW: Which & When', type: 'comparison' },
    { href: 'https://evil.test/compare/x', title: 'Unsafe comparison', type: 'comparison' },
  ] } }).termPages;
  const comparedAdamw = compared.find(function (page) { return page.name === 'adamw'; });
  assert.match(comparedAdamw.html, /<h2 id="compared-with">Compared with<\/h2><ul class="hub-columns"><li><a href="\/compare\/adam-vs-adamw">Adam vs AdamW: Which &amp; When<\/a><\/li><\/ul>/);
  assert.match(comparedAdamw.markdown, /## Compared with\n\n- \[Adam vs AdamW: Which & When\]\(https:\/\/aiengineeringfromscratch\.com\/compare\/adam-vs-adamw\)\n/);
  assert.doesNotMatch(comparedAdamw.html + comparedAdamw.markdown, /evil\.test|Unsafe comparison/);
  assert.equal(compared.filter(function (page) { return page.html.includes('id="compared-with"'); }).length, 1);
  const worktree = hubs.termPages.find(function (page) { return page.name === 'worktree'; });
  assert.match(worktree.html, /<p class="hub-label">Code<\/p><pre class="hub-code"><code>git worktree add \.\.\/app-login -b feature\/login\n/);

  assert.equal(hubBuilder.directAnswer({ term: 'Batch Size', aliases: [], means: 'The number of examples in one update.' }), 'Batch Size is the number of examples in one update.');
  assert.equal(hubBuilder.directAnswer({ term: 'Underfitting', aliases: [], means: 'A model has too little capacity.' }), 'Underfitting: A model has too little capacity.');
  assert.equal(hubBuilder.directAnswer({ term: 'Chunking', aliases: [], means: 'Dividing source material into units.' }), 'Chunking: Dividing source material into units.');
  assert.equal(hubBuilder.directAnswer({ term: 'Worktree', aliases: ['Git worktree'], means: 'A Git worktree is an extra directory.' }), 'A Git worktree is an extra directory.');
  assert.deepEqual(hubBuilder.splitConfusion('Top-k vs top-p: top-k uses a count. It is `a. B` here. Adam vs SGD: the first adapts.'), {
    comparisons: [{ label: 'Top-k vs top-p', text: 'Top-k uses a count. It is `a. B` here.' }, { label: 'Adam vs SGD', text: 'The first adapts.' }],
    rest: '',
  });
  assert.deepEqual(hubBuilder.splitConfusion('It is not a loss. Softmax vs sigmoid: softmax sums to one. Neither is a loss.', ['Softmax']), {
    comparisons: [{ label: 'Softmax vs sigmoid', text: 'Softmax sums to one. Neither is a loss.' }],
    rest: 'It is not a loss.',
  });
  assert.deepEqual(hubBuilder.splitConfusion('SGD vs Adam: SGD uses one rate. Embeddings differ. In practice, SGD means minibatch SGD. It still needs a schedule. Both SGD and Adam need tuning.', ['Stochastic Gradient Descent (SGD)', 'SGD']), {
    comparisons: [{ label: 'SGD vs Adam', text: 'SGD uses one rate. Embeddings differ.' }],
    rest: 'In practice, SGD means minibatch SGD. It still needs a schedule. Both SGD and Adam need tuning.',
  });
  const blocks = function (example) { return hubBuilder.termBlocks({ means: '', example: example }).example; };
  assert.deepEqual(blocks('An average of 2.0 gives `exp(2.0)`, about 7.4. Check `torch.cuda.is_available()` first. The weight is `0.03 * ln(100)`.'), []);
  assert.deepEqual(blocks('The update is `w = w - lr * g` and you run `pip install torch` first.'), ['w = w - lr * g', 'pip install torch']);

  const dated = hubBuilder.buildHubs({ ...args, dates: function () { return '2026-08-23'; } }).termPages.find(function (page) { return page.name === 'optimizer'; });
  assert.match(dated.html, /<p class="hub-updated">Last updated <time datetime="2026-08-23">23 August 2026<\/time><\/p>/);
  assert.ok(dated.html.indexOf('hub-updated') > dated.html.indexOf('class="hub-lede"'), 'the answer comes before the date');
  const page = hubGraph(dated.html).find(function (node) { return node['@type'] === 'WebPage'; });
  assert.equal(page.dateModified, '2026-08-23');
  assert.equal(page.mainEntity['@id'], 'https://aiengineeringfromscratch.com/glossary/optimizer#term');
  assert.match(dated.markdown, /\nLast updated: 2026-08-23\n/);
  const perTerm = hubBuilder.buildHubs({ ...args, dates: function () { return '2026-08-23'; }, termDates: new Map([['optimizer', '2026-09-30'], ['adamw', '2026-02-01']]) }).termPages;
  const termDate = function (name) { return perTerm.find(function (page) { return page.name === name; }); };
  assert.match(termDate('adamw').html, /Last updated <time datetime="2026-02-01">1 February 2026<\/time>/);
  assert.equal(termDate('adamw').updated, '2026-02-01');
  assert.equal(hubGraph(termDate('adamw').html).find(function (node) { return node['@type'] === 'WebPage'; }).dateModified, '2026-02-01');
  assert.equal(termDate('optimizer').updated, '2026-09-30', 'an entry with page data takes the later of its own date and the page data date');
  assert.equal(termDate('agent').updated, '2026-08-23', 'an entry with no date of its own falls back to the file date');
  const sitemapDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-term-sitemap-'));
  build.writeHubSitemaps({ phasePages: [], termPages: [termDate('adamw'), termDate('agent')] }, sitemapDir, function () { return '2026-08-23'; });
  const glossarySitemap = fs.readFileSync(path.join(sitemapDir, 'sitemap-glossary.xml'), 'utf8');
  fs.rmSync(sitemapDir, { recursive: true, force: true });
  assert.deepEqual(Array.from(glossarySitemap.matchAll(/<lastmod>([^<]+)<\/lastmod>/g), function (match) { return match[1]; }), ['2026-02-01', '2026-08-23']);

  assert.throws(function () { hubBuilder.buildHubs({ ...args, termData: { 'no-such-term': { title: 'No Such Term' } } }); }, /no term page: no-such-term/);
  assert.throws(function () { hubBuilder.buildHubs({ ...args, termData: { optimizer: { title: 'AdamW: Meaning and Definition' } } }); }, /share the title/);
});

test('phase hubs state real lesson counts, link every lesson, and answer a visible FAQ from data', function () {
  const { lessonManifest, hubs } = hubsFromSource();
  const coursePaths = Object.values(lessonManifest.lessons)
    .filter(function (entry) { return entry.context.kind === 'course'; })
    .map(function (entry) { return entry.path; });
  assert.equal(hubs.phasePages.length, new Set(coursePaths.map(phaseHubPath)).size);
  const titles = new Set();
  for (const page of hubs.phasePages) {
    const canonical = 'https://aiengineeringfromscratch.com/phase/' + page.name;
    const lessons = coursePaths.filter(function (lessonPath) { return phaseHubPath(lessonPath) === '/phase/' + page.name; });
    const title = decodeHtml(page.html.match(/<title>([^<]+)<\/title>/)[1]);
    assert.ok(title.endsWith(': ' + lessons.length + ' Free Lessons'), title);
    assert.ok(title.length <= 60 && !titles.has(title), title);
    titles.add(title);
    assert.equal(textOf(page.html.match(/<h1>([\s\S]*?)<\/h1>/)[1]), title);
    assert.equal(page.html.match(/<link rel="canonical" href="([^"]+)">/)[1], canonical);
    assert.ok(page.html.includes('href="/phase/' + page.name + '#lessons"'), page.name);
    for (const lessonPath of lessons) assert.ok(page.html.includes('href="' + lessonCleanPath(lessonPath) + '"'), lessonPath);
    const graph = hubGraph(page.html);
    assert.deepEqual(graph.map(function (node) { return node['@type']; }), ['Course', 'BreadcrumbList', 'FAQPage']);
    assert.equal(graph[0].hasPart.length, lessons.length);
    assert.equal(graph[0].isAccessibleForFree, true);
    assert.equal(graph[1].itemListElement[1].item, 'https://aiengineeringfromscratch.com/catalog');
    assert.equal(graph[1].itemListElement[2].item, canonical);
    assertVisibleFaq(page.html, graph[2]);
    assert.ok(graph[2].mainEntity.some(function (question) { return /^Is Phase \d+ free\?$/.test(question.name) && /free to read/.test(question.acceptedAnswer.text); }));
    assert.ok(graph[2].mainEntity.some(function (question) { return question.acceptedAnswer.text.includes(lessons.length + ' lessons'); }));
    assertHubLinksResolve(page.html, hubs, lessonManifest);
    assert.match(page.markdown, /^# .+: \d+ Free Lessons\n\nCanonical page: /);
  }
  const deepLearning = hubs.phasePages.find(function (page) { return page.name === 'deep-learning-core'; });
  assert.match(deepLearning.html, /<h1>Learn Deep Learning from Scratch: \d+ Free Lessons<\/h1>/);
  assert.match(deepLearning.html, /builds on <a href="\/phase\/ml-fundamentals">Phase 02: ML Fundamentals<\/a>/);
  assert.match(deepLearning.html, /<h3>What should I know before I start Phase 03\?<\/h3><p>The phase guide gives these prerequisites: /);
  assert.match(deepLearning.html, /The time estimates of all \d+ lessons add up to about \d+ hours\./);
});

test('lessons, the glossary page, and sitemaps link the new hubs without changing other pages', function (t) {
  const { glossary, lessonManifest, hubs } = hubsFromSource();
  for (const [lessonPath, terms] of Object.entries(hubs.lessonTerms)) {
    assert.ok(lessonManifest.lessons[lessonPath], lessonPath);
    for (const term of terms) assert.match(term.href, /^\/glossary[/#][a-z0-9-]+$/);
  }
  assert.ok(hubs.lessonTerms['phases/14-agent-engineering/01-the-agent-loop'].some(function (term) { return term.href === '/glossary/agent'; }), 'Learn it links reach the lesson');
  assert.ok(hubs.lessonTerms['phases/07-transformers-deep-dive/09-vision-transformers'].some(function (term) { return term.href === '/glossary/vision-transformer-vit'; }), 'title matches reach the lesson');
  for (const model of hubs.termModels) {
    assert.ok(hubs.glossaryIndex.includes(model.page ? 'href="glossary/' + model.slug + '"' : 'href="#' + model.slug + '"'), model.slug);
  }
  const set = JSON.parse(hubs.glossaryJsonLd.match(/<script type="application\/ld\+json">([\s\S]*)<\/script>/)[1]);
  assert.equal(set['@type'], 'DefinedTermSet');
  assert.equal(set.hasDefinedTerm.length, glossary.length);
  const page = fs.readFileSync(path.join(ROOT, 'site', 'glossary.html'), 'utf8');
  for (const marker of ['GLOSSARY-JSONLD:START', 'GLOSSARY-JSONLD:END', 'GLOSSARY-INDEX:START', 'GLOSSARY-INDEX:END']) assert.ok(page.includes('<!-- GENERATED:' + marker + ' -->'), marker);
  assert.match(page, /termPages\[entry\.slug\]/);

  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'aiefs-hub-sitemaps-'));
  t.after(function () { fs.rmSync(root, { recursive: true, force: true }); });
  build.writeLanguageSitemaps({ lessons: {} }, root, ['sitemap-phases.xml', 'sitemap-glossary.xml']);
  const index = fs.readFileSync(path.join(root, 'sitemap-index.xml'), 'utf8');
  assert.deepEqual(Array.from(index.matchAll(/<loc>([^<]+)<\/loc>/g), function (match) { return match[1]; }), [
    'https://aiengineeringfromscratch.com/sitemap.xml',
    'https://aiengineeringfromscratch.com/sitemap-phases.xml',
    'https://aiengineeringfromscratch.com/sitemap-glossary.xml',
  ]);
  assert.doesNotMatch(index, /lastmod/);
});

test('translated lesson pages keep the hub breadcrumb but leave out the English link block', async function () {
  const handler = lessonApi.createHandler({
    loadAssets: function () { return withTranslations(['hi']); },
    readTranslation: function () { return Promise.resolve(HINDI); },
  });
  const english = await invokeAsync(handler, { method: 'GET', url: PERCEPTRON_CLEAN });
  const hindi = await invokeAsync(handler, { method: 'GET', url: `${PERCEPTRON_CLEAN}?lang=hi` });
  assert.match(english.body, /<nav class="lesson-hub-links"/);
  assert.match(hindi.body, /<html lang="hi"/);
  assert.doesNotMatch(hindi.body, /<nav class="lesson-hub-links"/);
  assert.match(hindi.body, /"item":"https:\/\/aiengineeringfromscratch\.com\/phase\/deep-learning-core"/);
});

test('lesson route breadcrumbs point to the phase hub and list the terms the lesson teaches', function () {
  const assets = makeAssets();
  assets.lesson.lessonTerms = {
    'phases/01-math/01-vectors': [
      { term: 'Vector <Space>', href: '/glossary/vector-space' },
      { term: 'Unsafe', href: 'javascript:alert(1)' },
    ],
  };
  assets.lesson.interviews = {
    'phases/01-math/01-vectors': Array.from({ length: 8 }, function (_, index) {
      return { id: `math/question-${index + 1}`, title: `Question ${index + 1}`, href: `/interviews/math/question-${index + 1}` };
    }).concat([{ title: 'Unsafe question', href: 'https://evil.test/interviews/math/x' }]),
  };
  assets.lesson.comparisons = {
    'phases/01-math/01-vectors': [{ title: 'How to Learn Vectors', href: '/how-to/learn-vectors', type: 'guide' }].concat(Array.from({ length: 5 }, function (_, index) {
      return { title: `Vectors vs Thing ${index + 1}`, href: `/compare/vectors-vs-thing-${index + 1}`, type: 'comparison' };
    }), [{ title: 'Unsafe comparison', href: 'https://evil.test/compare/x', type: 'comparison' }]),
  };
  const handler = lessonApi.createHandler({ loadAssets: function () { return assets.lesson; } });
  const breadcrumbs = function (body) {
    const graph = JSON.parse(body.match(/<script type="application\/ld\+json" id="lessonJsonLd">([\s\S]*?)<\/script>/)[1])['@graph'];
    return graph.find(function (node) { return node['@type'] === 'BreadcrumbList'; }).itemListElement;
  };
  const course = invoke(handler, { method: 'GET', url: '/learn/math/vectors' });
  assert.equal(course.statusCode, 200);
  assert.deepEqual(breadcrumbs(course.body)[1], { '@type': 'ListItem', position: 2, name: 'Phase 01: Math Foundations', item: 'https://aiengineeringfromscratch.com/phase/math' });
  assert.match(course.body, /<nav class="lesson-hub-links"[^>]*>[\s\S]*<a href="\/phase\/math">Phase 01: Math Foundations<\/a>/);
  assert.match(course.body, /Terms in this lesson:<\/span> <a href="\/glossary\/vector-space">Vector &lt;Space&gt;<\/a>/);
  assert.doesNotMatch(course.body, /javascript:alert/);
  assert.match(course.body, /Interview questions:<\/span> <a href="\/interviews\/math\/question-1">Question 1<\/a>/);
  assert.equal((course.body.match(/<a href="\/interviews\/math\/question-\d+">/g) || []).length, 6, 'at most six interview links per lesson');
  assert.doesNotMatch(course.body, /evil\.test|Unsafe question/);
  assert.match(course.body, /<p class="lesson-hub-terms lesson-comparisons"><span>Comparisons:<\/span> <a href="\/compare\/vectors-vs-thing-1">Vectors vs Thing 1<\/a>, /);
  assert.equal((course.body.match(/<a href="\/compare\/vectors-vs-thing-\d+">/g) || []).length, 3, 'at most three comparison links per lesson');
  assert.doesNotMatch(course.body, /\/how-to\/learn-vectors|Unsafe comparison/);
  assert.ok(course.body.indexOf('lesson-comparisons') > course.body.indexOf('lesson-interviews'), 'comparisons follow the interview links');
  const partOf = JSON.parse(course.body.match(/<script type="application\/ld\+json" id="lessonJsonLd">([\s\S]*?)<\/script>/)[1])['@graph'][0].isPartOf;
  assert.deepEqual(partOf, { '@type': 'Course', name: 'Phase 01: Math Foundations', url: 'https://aiengineeringfromscratch.com/phase/math' });
  assert.doesNotMatch(course.body.match(/<script type="application\/ld\+json" id="lessonJsonLd">([\s\S]*?)<\/script>/)[1], /\.html/);
  assert.ok(course.body.indexOf('lesson-hub-links') > course.body.indexOf('<!-- AIFS:LESSON-FALLBACK:END -->'), 'the hub block sits outside the client-rendered region');

  const certification = invoke(handler, {
    method: 'GET',
    url: '/lesson?path=certifications%2Fclaude%2Flessons%2F01-models&track=claude-example',
    query: { path: 'certifications/claude/lessons/01-models', track: 'claude-example' },
  });
  assert.equal(certification.statusCode, 200);
  assert.equal(breadcrumbs(certification.body)[1].name, 'Certifications');
  assert.doesNotMatch(certification.body, /<nav class="lesson-hub-links"/);

  const withoutTerms = invoke(lessonApi.createHandler({ loadAssets: function () { return makeAssets().lesson; } }), { method: 'GET', url: '/learn/math/vectors' });
  assert.equal(withoutTerms.statusCode, 200);
  assert.match(withoutTerms.body, /<a href="\/phase\/math">/);
  assert.doesNotMatch(withoutTerms.body, /Terms in this lesson/);

  const template = fs.readFileSync(path.join(ROOT, 'site', 'lesson.html'), 'utf8');
  assert.ok(template.indexOf('<!-- AIFS:LESSON-HUBS:START -->') > template.indexOf('<!-- AIFS:LESSON-FALLBACK:END -->'));
  assert.match(template, /item: ORIGIN \+ hubPhase\.hub/);
  const functions = require('../vercel.json').functions['api/lesson.js'].includeFiles;
  assert.ok(functions.includes('site/lesson-terms.json'));
});

const { programmingLanguages, licenseName, automaticTranslations, courseFacts, syncFacts } = require('../site/course-facts');
const readSite = function (name) { return fs.readFileSync(path.join(ROOT, 'site', name), 'utf8'); };
const homePage = readSite('index.html');

function factValues(html, key) {
  return Array.from(html.matchAll(new RegExp(`data-fact="${key}"[^>]*>([^<]*)<`, 'g')), match => match[1]);
}

const facts = courseFacts({ lessons: Number(factValues(homePage, 'lessons')[0]), phases: Number(factValues(homePage, 'phases')[0]), updated: '2026-11-09' });

test('the language list comes from the main files of the lessons', () => {
  const languages = programmingLanguages();
  const names = languages.map(language => language.name);
  assert.deepEqual(names.slice().sort(), ['Go', 'Julia', 'Python', 'Rust', 'TypeScript']);
  for (const language of languages) assert.ok(language.lessons > 0, language.name);
  assert.deepEqual(languages.map(language => language.lessons), languages.map(language => language.lessons).sort((a, b) => b - a));
  assert.equal(facts.languages, names.join(', '));
  assert.equal(facts['language-count'], 'five');
  assert.equal(licenseName(), 'MIT');
  assert.match(fs.readFileSync(path.join(ROOT, 'LICENSE'), 'utf8'), /^MIT License/);
  assert.equal(Number(facts.translations), automaticTranslations());
  assert.ok(automaticTranslations() > 0);
});

test('facts are written into marked elements, code sentences and the course date', () => {
  const html = '<p><span data-fact="lessons">1</span> <b data-fact="languages">Python</b> <i data-fact="updated">1 May 2026</i> <span data-fact="unknown">x</span></p>'
    + '<meta content="Code in Python."><script>{"dateModified": "2026-01-01"}</script>';
  const synced = syncFacts(html, facts);
  assert.ok(synced.includes(`<span data-fact="lessons">${facts.lessons}</span>`));
  assert.match(synced, /<b data-fact="languages">Python, TypeScript, Rust, Julia, Go<\/b>/);
  assert.match(synced, /<i data-fact="updated">9 November 2026<\/i>/);
  assert.match(synced, /<span data-fact="unknown">x<\/span>/);
  assert.match(synced, /content="Code in Python, TypeScript, Rust, Julia and Go\."/);
  assert.match(synced, /"dateModified": "2026-11-09"/);
  const undated = syncFacts(html, courseFacts({ lessons: 1, phases: 1 }));
  assert.match(undated, /<i data-fact="updated">1 May 2026<\/i>/);
  assert.match(undated, /"dateModified": "2026-01-01"/);
  assert.equal(syncFacts(synced, facts), synced);
});

test('the home page answers what AI engineering is and states one set of course facts in its HTML', () => {
  assert.match(homePage, /<title>AI Engineering from Scratch \| Free AI Engineering Course<\/title>/);
  const section = homePage.slice(homePage.indexOf('id="what-is-ai-engineering"'), homePage.indexOf('id="contents"'));
  assert.ok(homePage.indexOf('id="what-is-ai-engineering"') > homePage.indexOf('<main id="main">'));
  assert.ok(homePage.indexOf('id="what-is-ai-engineering"') < homePage.indexOf('id="contents"'));
  assert.match(section, /<h2 [^>]*>What is AI engineering\?<\/h2>/);
  const answer = section.match(/<p>(AI engineering is [^<]+)<\/p>/)[1];
  const words = answer.split(/\s+/).length;
  assert.ok(words >= 40 && words <= 60, `${words} words`);
  for (const key of ['lessons', 'phases', 'languages', 'license', 'translations', 'updated']) {
    assert.equal(factValues(section, key).length, 1, key);
  }
  assert.match(section, /Price: free/);
  assert.doesNotMatch(section, /hours/i);
  const dated = { ...facts, updated: factValues(homePage, 'updated')[0] };
  for (const key of ['languages', 'languages-or', 'language-count', 'license', 'translations']) {
    for (const value of factValues(homePage, key)) assert.equal(value, dated[key], key);
  }
  assert.doesNotMatch(homePage, /four languages|Rust, or Julia|Rust, Julia\./);
  assert.equal(syncFacts(homePage, { ...facts, updated: '', updatedIso: '' }), homePage, 'the tracked page already holds the synced facts');
});

test('the course markup, the about page, the catalog and llms.txt take the same language list', () => {
  const graph = JSON.parse(homePage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const course = graph.find(node => node['@type'] === 'Course');
  assert.ok(course.description.endsWith(`Code in ${facts['languages-and']}.`));
  assert.match(course.license, /\/LICENSE$/);
  assert.match(course.dateModified, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(homePage, new RegExp(`<meta property="og:description" content="[^"]*Code in ${facts['languages-and']}\\.">`));
  assert.deepEqual(factValues(readSite('about.html'), 'languages-and'), [facts['languages-and']]);
  assert.match(readSite('catalog.html'), new RegExp(`<meta property="og:description" content="[^"]*Code in ${facts['languages-and']}\\.">`));
  const llms = readSite('llms.txt');
  assert.ok(llms.includes(`from linear algebra to autonomous agents. ${facts.languages}.\n`));
  assert.ok(llms.includes(`\nLicense: ${facts.license} (`));
  assert.ok(llms.includes(`\nProgramming languages: ${facts.languages}`));
});

test('the roadmap title leads with the search phrase and its counts are ones the build syncs', () => {
  const roadmap = readSite('roadmap.html');
  const title = roadmap.match(/<title>([^<]+)<\/title>/)[1];
  assert.match(title, /^AI Engineer Roadmap: \d+ Phases, \d+ Free Lessons$/);
  assert.ok(title.length <= 60);
  const lessons = homePage.match(/data-fact="lessons">(\d+)</)[1];
  const phases = homePage.match(/data-fact="phases">(\d+)</)[1];
  assert.equal(title, `AI Engineer Roadmap: ${phases} Phases, ${lessons} Free Lessons`);
});

function lessonSeoPage({ lang = 'en', canonical = '', alternates = {}, block = null, lessonPath = PERCEPTRON, globals = {} } = {}) {
  const lesson = readSite('lesson.html');
  const source = lesson.slice(lesson.indexOf('function updateLessonSeo('), lesson.indexOf('var headingHashRestoreFrame'));
  const node = function (values) {
    const attrs = Object.assign({}, values);
    return { attrs, textContent: '', setAttribute(name, value) { attrs[name] = value; this[name] = value; }, hasAttribute(name) { return name in attrs; }, remove() { if (page.block === this) page.block = null; }, ...values };
  };
  const metas = {};
  const page = { block: block ? Object.assign(node({ id: 'lessonJsonLd' }), { textContent: JSON.stringify(block) }) : null, canonical: canonical ? node({ href: canonical }) : null, metas };
  const document = {
    documentElement: { lang },
    head: { appendChild(child) { if (child.id === 'lessonJsonLd') page.block = child; } },
    createElement() { return node({}); },
    getElementById(id) { return id === 'lessonJsonLd' ? page.block : null; },
    querySelector(selector) {
      if (selector === 'link[rel="canonical"]') return page.canonical;
      if (selector === 'meta[name="aifs-lesson-path"]') return { content: lessonPath };
      const alternate = /^link\[rel="alternate"\]\[hreflang="([^"]+)"\]$/.exec(selector);
      if (alternate) return alternates[alternate[1]] ? { href: alternates[alternate[1]] } : null;
      return (metas[selector] = metas[selector] || node({}));
    },
  };
  const scope = Object.assign({
    document, location: { search: '' }, URL, URLSearchParams, encodeURIComponent,
    window: { AIFSLessonUrl: require('../site/progress.js').lessonUrl },
    certificationLesson: false, learningPathMode: false, learningPath: null,
    certificationContextTrack() { return null; },
    lessonDescription() { return 'A description.'; },
    phaseLessonForPath() { return { phase: { id: 3, name: 'Deep Learning Core', hub: '/phase/deep-learning-core' } }; },
  }, globals);
  page.update = new Function(...Object.keys(scope), `${source}; return updateLessonSeo;`)(...Object.values(scope));
  page.graph = function () { return JSON.parse(page.block.textContent)['@graph']; };
  page.setLang = function (value) { document.documentElement.lang = value; };
  return page;
}

test('the lesson page keeps server-rendered structured data, refreshes its own, and keeps a translated canonical', () => {
  const serverGraph = { '@context': 'https://schema.org', '@graph': [{ '@type': 'LearningResource', name: 'Server title' }] };
  const served = lessonSeoPage({ canonical: PERCEPTRON_URL, alternates: { en: PERCEPTRON_URL }, block: serverGraph });
  const serverBlock = served.block;
  served.update('Client title', '# Client title');
  assert.equal(served.block, serverBlock);
  assert.deepEqual(JSON.parse(served.block.textContent), serverGraph);
  assert.equal(served.canonical.href, PERCEPTRON_URL);

  const client = lessonSeoPage({ canonical: 'https://aiengineeringfromscratch.com/lesson' });
  client.update('First title', '# First title');
  assert.equal(client.canonical.href, PERCEPTRON_URL);
  assert.equal(client.metas['meta[property="og:url"]'].attrs.content, PERCEPTRON_URL);
  assert.equal(client.graph()[0].name, 'First title');
  assert.deepEqual(client.graph()[0].isPartOf, { '@type': 'Course', name: 'Phase 03: Deep Learning Core', url: 'https://aiengineeringfromscratch.com/phase/deep-learning-core' });
  assert.deepEqual(client.graph()[1].itemListElement.map(item => item.item), ['https://aiengineeringfromscratch.com', 'https://aiengineeringfromscratch.com/phase/deep-learning-core', PERCEPTRON_URL]);
  client.update('Second title', '# Second title');
  assert.equal(client.graph()[0].name, 'Second title', 'a block the page wrote itself is replaced on the next render');
  assert.doesNotMatch(client.block.textContent, /\.html/);

  const noHub = lessonSeoPage({ globals: { phaseLessonForPath() { return null; } } });
  noHub.update('Title', '# Title');
  assert.deepEqual(noHub.graph()[1].itemListElement[1], { '@type': 'ListItem', position: 2, name: 'Course catalog', item: 'https://aiengineeringfromscratch.com/catalog' });
  const certificationPath = 'certifications/claude/lessons/01-models';
  const certification = lessonSeoPage({ lessonPath: certificationPath, globals: { certificationLesson: true } });
  certification.update('Models', '# Models');
  assert.equal(certification.graph()[0].isPartOf.url, 'https://aiengineeringfromscratch.com/certifications');
  assert.equal(certification.graph()[1].itemListElement[1].item, 'https://aiengineeringfromscratch.com/certifications');
  assert.doesNotMatch(certification.block.textContent, /\.html/);

  const translatedUrl = PERCEPTRON_URL + '?lang=hi';
  const translated = lessonSeoPage({ lang: 'hi', canonical: translatedUrl, alternates: { en: PERCEPTRON_URL } });
  translated.update('पर्सेप्ट्रोन', '# पर्सेप्ट्रोन');
  assert.equal(translated.canonical.href, translatedUrl, 'an unreviewed translation keeps its own canonical after the page script runs');
  assert.equal(translated.metas['meta[property="og:url"]'].attrs.content, translatedUrl);
  assert.equal(translated.graph()[0].url, translatedUrl);
  assert.equal(translated.graph()[0].inLanguage, 'hi');

  const servedEnglish = function () {
    return { '@context': 'https://schema.org', '@graph': [
      { '@type': 'LearningResource', name: 'The Perceptron', headline: 'The Perceptron', description: 'English description.', url: PERCEPTRON_URL, mainEntityOfPage: PERCEPTRON_URL, inLanguage: 'en', isAccessibleForFree: true, timeRequired: 'PT60M', dateModified: '2026-11-09', teaches: ['Perceptron'], isPartOf: { '@type': 'Course', name: 'Phase 03: Deep Learning Core', url: 'https://aiengineeringfromscratch.com/phase/deep-learning-core' } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://aiengineeringfromscratch.com' }, { '@type': 'ListItem', position: 2, name: 'Phase 03: Deep Learning Core', item: 'https://aiengineeringfromscratch.com/phase/deep-learning-core' }, { '@type': 'ListItem', position: 3, name: 'The Perceptron', item: PERCEPTRON_URL }] },
    ] };
  };
  const same = lessonSeoPage({ canonical: PERCEPTRON_URL, alternates: { en: PERCEPTRON_URL }, block: servedEnglish() });
  same.update('The Perceptron', '# The Perceptron');
  assert.deepEqual(JSON.parse(same.block.textContent), servedEnglish(), 'the same lesson in the same language keeps the server graph');

  const switched = lessonSeoPage({ lang: 'hi', canonical: translatedUrl, alternates: { en: PERCEPTRON_URL }, block: servedEnglish() });
  const switchedBlock = switched.block;
  switched.update('पर्सेप्ट्रोन', '# पर्सेप्ट्रोन');
  assert.equal(switched.block, switchedBlock, 'the server block is updated in place');
  assert.equal(switched.block.hasAttribute('data-client'), false);
  const hindiResource = switched.graph()[0];
  assert.deepEqual([hindiResource.inLanguage, hindiResource.name, hindiResource.headline, hindiResource.description, hindiResource.url, hindiResource.mainEntityOfPage],
    ['hi', 'पर्सेप्ट्रोन', 'पर्सेप्ट्रोन', 'A description.', translatedUrl, translatedUrl]);
  assert.deepEqual(hindiResource.translationOfWork, { '@type': 'LearningResource', url: PERCEPTRON_URL });
  assert.deepEqual([hindiResource.timeRequired, hindiResource.isAccessibleForFree, hindiResource.isPartOf], ['PT60M', true, servedEnglish()['@graph'][0].isPartOf], 'server fields that do not depend on the language stay');
  assert.equal('dateModified' in hindiResource || 'teaches' in hindiResource, false, 'the English revision date and topic list do not describe a translation');
  assert.deepEqual(switched.graph()[1].itemListElement[2], { '@type': 'ListItem', position: 3, name: 'पर्सेप्ट्रोन', item: translatedUrl });
  assert.deepEqual(switched.graph()[1].itemListElement.slice(0, 2), servedEnglish()['@graph'][1].itemListElement.slice(0, 2));
  const afterSwitch = switched.block.textContent;
  switched.update('पर्सेप्ट्रोन', '# पर्सेप्ट्रोन');
  assert.equal(switched.block.textContent, afterSwitch);

  const otherLesson = lessonSeoPage({ canonical: 'https://aiengineeringfromscratch.com/learn/deep-learning-core/backpropagation', lessonPath: 'phases/03-deep-learning-core/03-backpropagation', block: servedEnglish() });
  otherLesson.update('Backpropagation', '# Backpropagation');
  assert.equal(otherLesson.block.hasAttribute('data-client'), true, 'a graph for another lesson is replaced');
  assert.equal(otherLesson.graph()[0].name, 'Backpropagation');
  assert.equal('timeRequired' in otherLesson.graph()[0], false);
});

test('the home page resumes the latest published lesson at its canonical URL', () => {
  const vm = require('node:vm');
  const saved = JSON.stringify({ schemaVersion: 2, lessons: {
    [PERCEPTRON]: { visitedAt: 1 },
    'phases/03-deep-learning-core/99-removed': { visitedAt: 2 },
    'certifications/claude/lessons/01-models': { visitedAt: 3 },
  } });
  const link = { getAttribute(name) { return this[name]; }, setAttribute(name, value) { this[name] = value; } };
  const label = { textContent: 'Start the Course' };
  const elements = { mastheadStart: link, mastheadStartLabel: label };
  const context = vm.createContext({
    document: {
      getElementById: id => elements[id] || null,
      addEventListener(name, listener) { if (name === 'DOMContentLoaded') this.ready = listener; },
    },
    window: { addEventListener() {} },
    localStorage: { getItem: key => key === 'aifs:progress:v2' ? saved : null },
    PHASES: [{ lessons: [{ url: PERCEPTRON }] }],
  });
  const scripts = [...homePage.matchAll(/<script src="(progress|start-guide|next-step|app)\.js[^"]*"([^>]*)>/g)];
  assert.equal(scripts.length, 4);
  for (const deferred of [false, true]) {
    for (const [, name, attrs] of scripts) {
      if (attrs.includes('defer') === deferred) vm.runInContext(readSite(name + '.js'), context);
    }
  }
  context.document.ready();
  assert.equal(label.textContent, 'Resume lesson');
  assert.equal(link.href, PERCEPTRON_CLEAN);
});

test('a language switch gives each language its own lesson URL and brings the served structured data back', () => {
  const hindiUrl = PERCEPTRON_URL + '?lang=hi';
  const arabicUrl = PERCEPTRON_URL + '?lang=ar';
  const course = { '@type': 'Course', name: 'Phase 03: Deep Learning Core', url: 'https://aiengineeringfromscratch.com/phase/deep-learning-core' };
  const trail = function (name, item) {
    return { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: 'https://aiengineeringfromscratch.com' }, { '@type': 'ListItem', position: 2, name: course.name, item: course.url }, { '@type': 'ListItem', position: 3, name, item }] };
  };
  const servedEnglish = function () {
    return { '@context': 'https://schema.org', '@graph': [
      { '@type': 'LearningResource', name: 'The Perceptron - Deep Learning Core', headline: 'The Perceptron - Deep Learning Core', description: 'English description.', url: PERCEPTRON_URL, mainEntityOfPage: PERCEPTRON_URL, inLanguage: 'en', isAccessibleForFree: true, timeRequired: 'PT60M', dateModified: '2026-11-09', teaches: ['Perceptron'], isPartOf: course },
      trail('The Perceptron - Deep Learning Core', PERCEPTRON_URL),
    ] };
  };
  const servedHindi = function () {
    return { '@context': 'https://schema.org', '@graph': [
      { '@type': 'LearningResource', name: 'पर्सेप्ट्रोन', headline: 'पर्सेप्ट्रोन', description: 'हिंदी विवरण।', url: hindiUrl, mainEntityOfPage: hindiUrl, inLanguage: 'hi', translationOfWork: { '@type': 'LearningResource', url: PERCEPTRON_URL }, isAccessibleForFree: true, timeRequired: 'PT60M', isPartOf: course },
      trail('पर्सेप्ट्रोन', hindiUrl),
    ] };
  };

  const page = lessonSeoPage({ canonical: PERCEPTRON_URL, alternates: { en: PERCEPTRON_URL, 'x-default': PERCEPTRON_URL }, block: servedEnglish() });
  page.update('The Perceptron', '# The Perceptron');
  assert.deepEqual(JSON.parse(page.block.textContent), servedEnglish());

  page.setLang('hi');
  page.update('पर्सेप्ट्रोन', '# पर्सेप्ट्रोन');
  assert.equal(page.canonical.href, hindiUrl, 'a translation with no hreflang link still gets its own canonical');
  assert.equal(page.metas['meta[property="og:url"]'].attrs.content, hindiUrl);
  assert.deepEqual([page.graph()[0].inLanguage, page.graph()[0].url, page.graph()[0].mainEntityOfPage], ['hi', hindiUrl, hindiUrl]);
  assert.deepEqual(page.graph()[0].translationOfWork, { '@type': 'LearningResource', url: PERCEPTRON_URL });
  assert.notEqual(page.graph()[0].url, page.graph()[0].translationOfWork.url);
  assert.equal(page.graph()[1].itemListElement[2].item, hindiUrl);
  assert.equal('dateModified' in page.graph()[0] || 'teaches' in page.graph()[0], false);

  page.setLang('ar');
  page.update('بيرسبترون', '# بيرسبترون');
  assert.equal(page.canonical.href, arabicUrl);
  assert.deepEqual([page.graph()[0].inLanguage, page.graph()[0].url, page.graph()[0].name], ['ar', arabicUrl, 'بيرسبترون']);
  assert.deepEqual(page.graph()[0].translationOfWork, { '@type': 'LearningResource', url: PERCEPTRON_URL });

  page.setLang('en');
  page.update('The Perceptron', '# The Perceptron');
  assert.equal(page.canonical.href, PERCEPTRON_URL);
  assert.equal(page.metas['meta[property="og:url"]'].attrs.content, PERCEPTRON_URL);
  assert.deepEqual(JSON.parse(page.block.textContent), servedEnglish(), 'English gets the served graph back, with its revision date, topics and heading');
  assert.equal(page.block.hasAttribute('data-client'), false);

  const translated = lessonSeoPage({ lang: 'hi', canonical: hindiUrl, alternates: { en: PERCEPTRON_URL, 'x-default': PERCEPTRON_URL }, block: servedHindi() });
  translated.update('पर्सेप्ट्रोन', '# पर्सेप्ट्रोन');
  assert.deepEqual(JSON.parse(translated.block.textContent), servedHindi());
  translated.setLang('en');
  translated.update('The Perceptron', '# The Perceptron');
  const english = translated.graph()[0];
  assert.deepEqual([english.inLanguage, english.name, english.headline, english.url, english.mainEntityOfPage], ['en', 'The Perceptron', 'The Perceptron', PERCEPTRON_URL, PERCEPTRON_URL]);
  assert.equal('translationOfWork' in english || 'dateModified' in english || 'teaches' in english, false, 'a page served as a translation holds no English revision date or topics to show');
  assert.equal(translated.canonical.href, PERCEPTRON_URL);
  translated.setLang('hi');
  translated.update('पर्सेप्ट्रोन', '# पर्सेप्ट्रोन');
  assert.deepEqual(JSON.parse(translated.block.textContent), servedHindi(), 'the served translation comes back unchanged');
  assert.equal(translated.canonical.href, hindiUrl);
});

test('built glossary pages link the comparisons that the compare map names for their term', () => {
  const map = JSON.parse(readSite('compare-map.json'));
  assert.ok(Object.keys(map.terms).length > 0);
  for (const [slug, links] of Object.entries(map.terms)) {
    const html = readSite(`hubs/glossary/${slug}.html`);
    const section = /<h2 id="compared-with">Compared with<\/h2>([\s\S]*?)<\/section>/.exec(html);
    assert.ok(section, slug);
    assert.deepEqual(Array.from(section[1].matchAll(/<a href="([^"]+)">/g), match => match[1]), links.map(link => link.href), slug);
  }
  const lessons = JSON.parse(readSite('lesson-terms.json')).comparisons;
  assert.deepEqual(lessons, map.lessons);
});
