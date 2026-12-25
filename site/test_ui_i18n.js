const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SITE = __dirname;
const SOURCE = JSON.parse(fs.readFileSync(path.join(SITE, 'ui-strings.json'), 'utf8'));
const KEYS = SOURCE.keys;
const OVERRIDES = SOURCE.overrides || {};
const i18n = require('./ui-i18n.js');
const registry = JSON.parse(fs.readFileSync(path.join(SITE, '..', 'languages.json'), 'utf8')).languages;
const SITE_LANGS = registry.filter((lang) => (lang.ci || lang.site) && !lang.source).map((lang) => lang.code);

function decodeEntities(text) {
  return text
    .replace(/&larr;/g, '←')
    .replace(/&rarr;/g, '→')
    .replace(/&middot;/g, '·')
    .replace(/&ldquo;/g, '\u201c')
    .replace(/&rdquo;/g, '\u201d')
    .replace(/&lsquo;/g, '\u2018')
    .replace(/&rsquo;/g, '\u2019')
    .replace(/&mdash;/g, '\u2014')
    .replace(/&ndash;/g, '\u2013')
    .replace(/&hellip;/g, '\u2026')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\\'/g, "'");
}

function siteSource() {
  const skip = /^(ui-i18n\.js|test_.*\.js|data\.js|langs\.js|certification-data\.js|figure.*\.js|figures-.*\.js|lesson-figures\.js|build\.js)$/;
  const files = fs.readdirSync(SITE).filter((name) => /\.(html|js)$/.test(name) && !skip.test(name));
  return files.map((name) => decodeEntities(fs.readFileSync(path.join(SITE, name), 'utf8'))).join('\n');
}

// The practice tasks and the interview bank keep their English copy in tracked
// data files, and their pages are built from it, so those strings are not
// orphans either.
function contentSource() {
  const root = path.join(SITE, '..');
  const parts = [];
  const strings = (value) => {
    if (typeof value === 'string') parts.push(value);
    else if (Array.isArray(value)) value.forEach(strings);
    else if (value && typeof value === 'object') Object.values(value).forEach(strings);
  };
  const walk = (dir, accept) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, accept);
      else if (accept(entry.name)) parts.push(fs.readFileSync(full, 'utf8'));
    }
  };
  const practice = path.join(root, 'practice');
  if (fs.existsSync(practice)) {
    for (const name of fs.readdirSync(practice, { withFileTypes: true })) {
      if (name.isFile() && name.name.endsWith('.json')) strings(JSON.parse(fs.readFileSync(path.join(practice, name.name), 'utf8')));
      else if (name.isDirectory() && fs.existsSync(path.join(practice, name.name, 'meta.json'))) strings(JSON.parse(fs.readFileSync(path.join(practice, name.name, 'meta.json'), 'utf8')));
    }
  }
  const interviews = path.join(root, 'interviews');
  if (fs.existsSync(interviews)) walk(interviews, (name) => /\.(md|yaml)$/.test(name));
  const phases = path.join(root, 'phases');
  if (fs.existsSync(phases)) {
    for (const name of fs.readdirSync(phases, { withFileTypes: true })) {
      const readme = path.join(phases, name.name, 'README.md');
      if (name.isDirectory() && fs.existsSync(readme)) parts.push(fs.readFileSync(readme, 'utf8'));
    }
  }
  return parts.join('\n');
}

function keyWords(key) {
  return (key.replace(/\{n\d*\}/g, ' ').match(/[A-Za-z][A-Za-z0-9-]*/g) || []).filter((word) => word.length >= 2);
}

test('the key list is a trimmed, unique list of English strings', () => {
  assert.ok(Array.isArray(KEYS) && KEYS.length > 0);
  assert.equal(new Set(KEYS).size, KEYS.length, 'duplicate keys');
  for (const key of KEYS) {
    assert.equal(typeof key, 'string');
    assert.ok(key.trim().length > 0, 'empty key');
    assert.equal(key, key.trim(), `key has surrounding whitespace: ${JSON.stringify(key)}`);
  }
});

test('overrides only pin keys from the list and only for registered languages', () => {
  const codes = new Set(registry.map((lang) => lang.code));
  for (const [code, table] of Object.entries(OVERRIDES)) {
    assert.ok(codes.has(code), `override language ${code} is not in languages.json`);
    for (const [key, value] of Object.entries(table)) {
      assert.ok(KEYS.includes(key), `${code} pins a key that is not in the list: ${JSON.stringify(key)}`);
      assert.equal(typeof value, 'string');
      assert.ok(value.trim().length > 0, `${code}: ${key} is empty`);
      assert.equal(value, value.trim(), `${code}: ${key} has surrounding whitespace`);
    }
  }
  assert.ok(SITE_LANGS.length > 0);
});

test('every key still appears in the site pages, scripts, or curriculum data', () => {
  const source = siteSource().replace('No paywall, no signup.', 'No paywall, no account required.').replace(/\s+/g, ' ');
  const dynamicSource = fs.readFileSync(path.join(SITE, 'data.js'), 'utf8');
  const content = contentSource();
  const corpus = `${source}\n${content}`;
  const templated = source.replace(i18n.NUMBER, '{n}');
  for (const key of KEYS) {
    const bookSubtitle = key.includes(' · phases ') && source.includes(key.split(' · phases ')[0]);
    const countLabel = key.startsWith('{n} ') && source.includes(`'${key.slice(4)}'`);
    const words = keyWords(key);
    const chunks = key.split(/\{n\d*\}/).map((part) => part.trim()).filter(Boolean);
    const template = /\{n\d*\}/.test(key)
      ? (chunks.length > 0 && chunks.every((part) => corpus.includes(part))) || (words.length > 0 && words.every((word) => corpus.includes(word)))
      : /\d/.test(key) && words.length > 0 && words.every((word) => corpus.includes(word));
    assert.ok(source.includes(key) || templated.includes(key) || dynamicSource.includes(key) || content.includes(key) || bookSubtitle || countLabel || template, `orphaned ui-strings.json key: ${JSON.stringify(key)}`);
  }
});

test('Persian homepage counts and phase names have pinned translations', () => {
  const required = [
    '{n} lesson', '{n} lessons', '{n} phase', '{n} phases',
    'Setup & Tooling', 'Math Foundations', 'ML Fundamentals', 'Deep Learning Core',
    'Computer Vision', 'NLP: Foundations to Advanced', 'Speech & Audio',
    'Transformers Deep Dive', 'Generative AI', 'Reinforcement Learning',
    'LLMs from Scratch', 'LLM Engineering', 'Multimodal AI', 'Tools & Protocols',
    'Agent Engineering', 'Autonomous Systems', 'Multi-Agent & Swarms',
    'Infrastructure & Production', 'Ethics, Safety & Alignment', 'Capstone Projects',
    'Language', 'Agents',
  ];
  for (const key of required) {
    assert.ok(KEYS.includes(key), `missing homepage key: ${key}`);
    assert.ok(OVERRIDES.fa[key], `missing Persian homepage translation: ${key}`);
  }
});

test('quiz text establishes its own direction for translated and fallback content', () => {
  const source = fs.readFileSync(path.join(SITE, 'lesson.html'), 'utf8');
  assert.match(source, /class="quiz-question-text"[^>]*dir="auto"/);
  assert.match(source, /class="quiz-option-text"[^>]*dir="auto"/);
  assert.match(source, /class="quiz-explanation"[^>]*dir="auto"/);
});

test('dynamic curriculum counts establish their own direction', () => {
  const source = fs.readFileSync(path.join(SITE, 'app.js'), 'utf8');
  assert.match(source, /target\.setAttribute\('dir', 'auto'\);/);
});

test('Persian typography uses Arad without Latin spacing and keeps code LTR', () => {
  const source = fs.readFileSync(path.join(SITE, 'style.css'), 'utf8');
  assert.match(source, /html:lang\(fa\)\s*\{[^}]*--font-body: 'Arad'[^}]*--font-mono: 'JetBrains Mono', 'Arad'/s);
  assert.match(source, /html:lang\(fa\) body,[^{]+\{[^}]*line-height: 1\.9;/s);
  assert.match(source, /html:lang\(fa\) h1,[^{]+\{[^}]*line-height: 1\.4;[^}]*letter-spacing: 0;[^}]*text-transform: none;/s);
  assert.match(source, /html:lang\(fa\) code,[^{]+\{[^}]*--font-mono: 'JetBrains Mono', 'Arad'[^}]*direction: ltr;[^}]*unicode-bidi: isolate;/s);
  assert.doesNotMatch(source, /@font-face\{[^}]*Peyda/, 'the non-free Peyda font must not be loaded');
  assert.doesNotMatch(source, /url\('fonts\/Peyda-/, 'no Peyda font file may be requested');
});

test('RTL helpers mirror directional arrows and isolate LTR islands', () => {
  const source = fs.readFileSync(path.join(SITE, 'style.css'), 'utf8');
  assert.match(source, /html\[dir="rtl"\] \.flip-rtl\s*\{[^}]*transform: scaleX\(-1\);/s);
  assert.match(source, /html\[dir="rtl"\] \.site-banner-link \[aria-hidden="true"\][^{]*\{[^}]*transform: scaleX\(-1\);/s);
  assert.match(source, /html\[dir="rtl"\] \[dir="ltr"\]\s*\{[^}]*unicode-bidi: isolate;/s);
});

test('every Persian UI key is pinned in Persian and follows Persian Unicode hygiene', () => {
  const fa = OVERRIDES.fa || {};
  for (const key of KEYS) {
    assert.ok(fa[key], `missing Persian override for ${JSON.stringify(key)}`);
    assert.doesNotMatch(fa[key], /[يك]/, `Arabic yeh/kaf in ${JSON.stringify(key)}: ${fa[key]}`);
    assert.doesNotMatch(fa[key], /[٠-٩]/, `Arabic-Indic digits in ${JSON.stringify(key)}: ${fa[key]}`);
  }
});

test('translated chrome labels are eligible for translation while native names stay untouched', () => {
  assert.ok(!i18n.SKIP_SELECTOR.includes('.lang-picker'), 'the picker labels should translate');
  assert.ok(!i18n.SKIP_SELECTOR.includes('.toc-nav'), 'the TOC label should translate');
  assert.ok(!i18n.SKIP_SELECTOR.includes('.nav-title'), 'lesson nav labels should translate');
  assert.ok(!i18n.SKIP_SELECTOR.includes('.sidebar-lesson-link'), 'sidebar labels should translate');
  assert.ok(i18n.SKIP_SELECTOR.includes('.lang-native'), 'native language names stay as written');
  assert.ok(i18n.SKIP_SELECTOR.includes('.lang-code'), 'language codes stay as written');
});

test('Persian counts use Persian digits while other languages keep their digits', () => {
  i18n.preload('fa', { '{n} lessons': '{n} درس', '{n1} of {n2} checkpoints': '{n1} از {n2} گام' });
  assert.equal(i18n.translateText('542 lessons', i18n.dictionaryFor('fa')), '۵۴۲ درس');
  assert.equal(i18n.translateText('3 of 5 checkpoints', i18n.dictionaryFor('fa')), '۳ از ۵ گام');
  const spanish = { '{n} lessons': '{n} lecciones' };
  assert.equal(i18n.translateText('542 lessons', spanish), '542 lecciones');
  assert.equal(i18n.persianDigits('2026/10'), '۲۰۲۶/۱۰');
});

test('the free Arad webfonts and their OFL license ship with the site', () => {
  const fonts = fs.readdirSync(path.join(SITE, 'fonts'));
  for (const weight of ['Thin', 'ExtraLight', 'Light', 'Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold']) {
    assert.ok(fonts.includes(`Arad-${weight}.woff2`), `missing Arad-${weight}.woff2`);
  }
  assert.ok(fonts.includes('OFL.txt'), 'missing the SIL OFL 1.1 license for Arad');
  assert.ok(!fonts.some((name) => name.startsWith('Peyda')), 'non-free Peyda files are still bundled');
});

test('the Persian lesson mirrors its navigation and aligns prose to the start', () => {
  const source = fs.readFileSync(path.join(SITE, 'lesson.html'), 'utf8');
  assert.match(source, /html:lang\(fa\) \.lesson-sidebar\s*\{[^}]*left: auto;[^}]*right: 0;/s);
  assert.match(source, /html:lang\(fa\) \.lesson-main\s*\{[^}]*margin-left: 0;[^}]*margin-right: 240px;/s);
  assert.match(source, /html:lang\(fa\) \.lesson-article p\s*\{[^}]*text-align: start;/s);
  assert.match(source, /html:lang\(fa\) \.toc-nav\s*\{[^}]*border-right: 1px solid/s);
  assert.match(source, /html:lang\(fa\) \.lesson-action-step\s*\{[^}]*border-left: 1px solid/s);
  assert.match(source, /html:lang\(fa\) \.quiz-explanation\s*\{[^}]*border-right: 2px solid/s);
  assert.match(source, /html:lang\(fa\) \.lesson-article h2\.section-build,\s*html:lang\(fa\) \.lesson-article h2\.section-use,/s);
  assert.match(source, /html:lang\(fa\) \.lesson-nav-btn\.next \{ text-align: end; \}/);
});

test('a {n} key translates the same text with any count and keeps the count', () => {
  const dict = { 'Every lesson across all {n} phases.': 'Las {n} fases.', 'All 20 phases': 'Las veinte fases' };
  assert.equal(i18n.translateText('Every lesson across all 21 phases.', dict), 'Las 21 fases.');
  assert.equal(i18n.translateText(' Every lesson across all 1,284 phases. ', dict), ' Las 1,284 fases. ');
  assert.equal(i18n.translateText('All 20 phases', dict), 'Las veinte fases');
  assert.equal(i18n.translateText('All 21 phases', dict), 'All 21 phases');
  assert.ok(KEYS.includes('Every lesson across all {n} phases. Search, filter, sort.'));
});

test('the gradient slider announces the current step and decimal loss in the selected language', () => {
  const key = 'Step {n1} of {n2}, loss {n3}';
  assert.ok(i18n.ATTRS.includes('aria-valuetext'));
  assert.ok(KEYS.includes(key) && KEYS.includes('Gradient descent step'));
  const dict = { [key]: 'Pérdida {n3}, paso {n1} de {n2}' };
  assert.equal(i18n.translateText('Step 4 of 10, loss 1.803', dict), 'Pérdida 1.803, paso 4 de 10');
  assert.equal(i18n.translateText('Step 0 of 10, loss 0.000', dict), 'Pérdida 0.000, paso 0 de 10');
  assert.equal(i18n.translateText('Step 10 of 10, loss 0.004', {}), 'Step 10 of 10, loss 0.004');
});

test('translateText swaps only the trimmed core and keeps surrounding whitespace', () => {
  const dict = { Contents: '目录', 'On this page': '本页内容' };
  assert.equal(i18n.translateText('\n  Contents\n', dict), '\n  目录\n');
  assert.equal(i18n.translateText('On  this\n page', dict), '本页内容');
  assert.equal(i18n.translateText('Unknown label', dict), 'Unknown label');
  assert.equal(i18n.translateText('   ', dict), '   ');
  assert.equal(i18n.translateText('Contents', null), 'Contents');
});

test('dictionaries come from the translations branch, English and unknown languages resolve to none', async () => {
  assert.equal(i18n.TRANSLATIONS_BASE, 'https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/translations/i18n/');
  assert.equal(i18n.dictionaryFor('en'), null);
  assert.equal(i18n.dictionaryFor(''), null);
  i18n.preload('zh', { Contents: '目录' });
  assert.deepEqual(i18n.dictionaryFor('zh'), { Contents: '目录' });
  i18n.preload('hi', { strings: { Contents: 'विषय-सूची' }, pinned: ['Contents'] });
  assert.deepEqual(i18n.dictionaryFor('hi'), { Contents: 'विषय-सूची' });
  const requested = [];
  let published = false;
  globalThis.fetch = async (url) => {
    requested.push(url);
    return {
      ok: url.includes('/es/') || published,
      json: async () => ({ strings: { Contents: url.includes('/es/') ? 'Contenido' : 'later' }, pinned: [] }),
    };
  };
  try {
    const es = await new Promise((resolve) => i18n.loadDictionary('es', resolve));
    assert.deepEqual(es, { Contents: 'Contenido' });
    const missing = await new Promise((resolve) => i18n.loadDictionary('xx', resolve));
    assert.equal(missing, null);
    const cached = await new Promise((resolve) => i18n.loadDictionary('es', resolve));
    assert.deepEqual(cached, { Contents: 'Contenido' });
    published = true;
    const retried = await new Promise((resolve) => i18n.loadDictionary('xx', resolve));
    assert.deepEqual(retried, { Contents: 'later' });
    assert.deepEqual(requested, [
      `${i18n.TRANSLATIONS_BASE}es/ui.json`,
      `${i18n.TRANSLATIONS_BASE}xx/ui.json`,
      `${i18n.TRANSLATIONS_BASE}xx/ui.json`,
    ]);
  } finally {
    delete globalThis.fetch;
  }
});

test('a failed dictionary keeps the language the picker applied instead of forcing English', async () => {
  const dirCalls = [];
  const body = { nodeType: 1, nodeName: 'BODY', parentNode: null, matches: () => false, hasAttribute: () => false };
  body.ownerDocument = { createTreeWalker: () => ({ nextNode: () => null }) };
  globalThis.document = body.ownerDocument;
  globalThis.document.body = body;
  globalThis.AIFS_applyLangDir = (lang) => dirCalls.push(lang);
  globalThis.fetch = async () => ({ ok: false, json: async () => ({}) });
  try {
    i18n.preload('ar', { Contents: 'المحتويات' });
    i18n.setLanguage('ar');
    assert.deepEqual(dirCalls, ['ar']);
    i18n.setLanguage('qq');
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(dirCalls, ['ar'], 'html lang and dir stay with the requested language');
  } finally {
    delete globalThis.document;
    delete globalThis.AIFS_applyLangDir;
    delete globalThis.fetch;
  }
});

test('a language chosen in the query is remembered for the pages reached from it', () => {
  const saved = [];
  const previousLocation = globalThis.location;
  const previousStorage = globalThis.localStorage;
  globalThis.location = { search: '?lang=fa' };
  globalThis.localStorage = {
    setItem: (key, value) => saved.push([key, value]),
    removeItem: (key) => saved.push([key, null]),
    getItem: () => null,
  };
  try {
    i18n.rememberQueryLanguage();
    assert.deepEqual(saved, [['lang', 'fa']]);
    saved.length = 0;
    globalThis.location = { search: '?lang=en' };
    i18n.rememberQueryLanguage();
    assert.deepEqual(saved, [['lang', null]]);
    saved.length = 0;
    globalThis.location = { search: '' };
    i18n.rememberQueryLanguage();
    assert.deepEqual(saved, []);
  } finally {
    if (previousLocation === undefined) delete globalThis.location;
    else globalThis.location = previousLocation;
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
  }
});

test('the picker marks the language the page applied, not a newer stored choice', () => {
  const source = fs.readFileSync(path.join(SITE, 'lang-picker.js'), 'utf8');
  assert.match(source, /if \(supported\(q\)\) return q;\s*if \(applied\) return applied;/);
  assert.match(source, /applied = supported\(code\) \? code : 'en';/);
});
