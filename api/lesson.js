const fs = require('fs');
const path = require('path');
const { parseMd, prerenderedCode } = require('../site/lesson-markdown');
const { representation, prefersJson, quality, problem, pageError } = require('../lib/agent-http');
const { lessonDocumentSeo, seoTitleFor } = require('../lib/lesson-document');
const { cardTags, cardUrl, lessonCard } = require('../lib/og-cards');
const { readTranslationResult: readTranslationFromSource, TRANSLATION_LANGUAGES, isIndexedLanguage, translationsOf, lessonUrl, NATIVE_NAMES, RTL_LANGUAGES, OG_LOCALES } = require('../lib/lesson-translations');
const { phaseHubPath, phaseLabel, lessonCleanPath } = require('../lib/hub-routes');
const { AGENT_DIRECTIVE_MARKDOWN, withMarkdownDirective } = require('../lib/agent-directive');

const REPO_ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://aiengineeringfromscratch.com';
const SEO_START = '<!-- AIFS:LESSON-SEO:START -->';
const SEO_END = '<!-- AIFS:LESSON-SEO:END -->';
const FALLBACK_START = '<!-- AIFS:LESSON-FALLBACK:START -->';
const FALLBACK_END = '<!-- AIFS:LESSON-FALLBACK:END -->';
const HUBS_START = '<!-- AIFS:LESSON-HUBS:START -->';
const HUBS_END = '<!-- AIFS:LESSON-HUBS:END -->';
const LESSON_QUERY_NAMES = new Set(['path', 'track', 'fromTrack', 'learningPath', 'lang', 'playground', 'ttsTest', 'legacy']);
const CLEAN_QUERY_NAMES = ['cleanPhase', 'cleanLesson'];
const MARKDOWN_FORMAT = 'md';
const SOURCE_BLOB = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/';
const SOURCE_RAW = 'https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/';
const CLEAN_SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
const MAX_HUB_LINKS = 6;
const MAX_COMPARISON_LINKS = 3;
const cleanLessonIndexes = new WeakMap();
const LEARNING_PATH_ALIASES = Object.freeze({
  'mcp-engineering': 'model-context-protocol',
});
const PAGE_CACHE = 'public, max-age=0, s-maxage=86400, must-revalidate';
const TRANSLATED_CACHE = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800';
const RETRY_CACHE = 'public, max-age=0, s-maxage=300, must-revalidate';

let productionAssets;

function loadProductionAssets() {
  if (!productionAssets) {
    const manifest = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson-seo.json'), 'utf8'));
    let lessonTerms = {};
    let cheatsheets = {};
    let practice = {};
    let interviews = {};
    let comparisons = {};
    try {
      practice = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'practice-map.json'), 'utf8')).lessons || {};
    } catch (_) {}
    try {
      cheatsheets = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'cheatsheet-map.json'), 'utf8')).lessons || {};
    } catch (_) {}
    try {
      const links = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson-terms.json'), 'utf8'));
      lessonTerms = links.lessons || {};
      interviews = links.interviews || {};
      comparisons = links.comparisons || {};
    } catch (_) {}
    productionAssets = {
      template: fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson.html'), 'utf8'),
      manifest,
      lessonTerms,
      cheatsheets,
      practice,
      interviews,
      comparisons,
      readMarkdown: function (lessonPath) {
        return fs.readFileSync(path.join(REPO_ROOT, lessonPath, 'docs', 'en.md'), 'utf8');
      },
      readCode: function (lessonPath) {
        return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'site', 'lesson-code', `${lessonPath}.json`), 'utf8')).blocks;
      },
      languageCodes: ['en'].concat(TRANSLATION_LANGUAGES),
    };
  }
  return productionAssets;
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/&/g, '\\u0026')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e');
}

function queryValue(req, name) {
  const direct = req.query && req.query[name];
  if (Array.isArray(direct)) return '';
  if (typeof direct === 'string') return direct;
  try {
    return new URL(req.url || '/', 'http://localhost').searchParams.get(name) || '';
  } catch (_) {
    return '';
  }
}

function queryNames(req) {
  const names = new Set();
  if (req.query && typeof req.query === 'object') {
    Object.keys(req.query).forEach(function (name) { names.add(name); });
  }
  try {
    new URL(req.url || '/', 'http://localhost').searchParams.forEach(function (_, name) {
      names.add(name);
    });
  } catch (_) {}
  return names;
}

function rawUrlQuery(req) {
  const requestUrl = typeof req.url === 'string' ? req.url : '';
  const queryIndex = requestUrl.indexOf('?');
  if (queryIndex < 0) return null;
  const fragmentIndex = requestUrl.indexOf('#', queryIndex);
  return requestUrl.slice(queryIndex + 1, fragmentIndex < 0 ? undefined : fragmentIndex);
}

function isLocalRequest(req) {
  const headers = req && req.headers && typeof req.headers === 'object' ? req.headers : {};
  const forwardedHost = String(headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || String(headers.host || '').trim();
  try {
    const hostname = new URL(`http://${host || 'invalid'}`).hostname;
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch (_) {
    return false;
  }
}

function hasQuery(req, name) {
  return queryNames(req).has(name);
}

function requestPathname(req) {
  try {
    return new URL(req.url || '/', 'http://localhost').pathname;
  } catch (_) {
    return '';
  }
}

function cleanRequestPath(req) {
  const pathname = requestPathname(req);
  if (pathname === '/lesson' || pathname === '/lesson.html' || pathname === '/lesson.md') return '';
  const direct = /^(\/learn\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*)(?:\.md)?$/.exec(pathname);
  if (direct) return direct[1];
  const phase = queryValue(req, 'cleanPhase');
  const lesson = queryValue(req, 'cleanLesson');
  return CLEAN_SEGMENT.test(phase) && CLEAN_SEGMENT.test(lesson) ? `/learn/${phase}/${lesson}` : '';
}

function lessonPathForCleanPath(manifest, cleanPath) {
  let index = cleanLessonIndexes.get(manifest);
  if (!index) {
    index = new Map();
    for (const lessonPath of Object.keys(manifest.lessons)) {
      const clean = lessonCleanPath(lessonPath);
      if (clean && !index.has(clean)) index.set(clean, lessonPath);
    }
    cleanLessonIndexes.set(manifest, index);
  }
  return index.get(cleanPath) || '';
}

function withoutCleanNames(query) {
  const params = new URLSearchParams(query);
  for (const name of CLEAN_QUERY_NAMES) params.delete(name);
  params.delete('format');
  return params.toString();
}

function markdownSuffix(req) {
  return /\.md$/.test(requestPathname(req)) || queryValue(req, 'format') === MARKDOWN_FORMAT;
}

function sourceBases(entry, lessonPath) {
  const match = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)\/(?:tree|blob)\/([^?#]+)$/.exec(String(entry.sourceUrl || ''));
  const location = match ? match[3].replace(/\/+$/, '') : '';
  const suffix = `/${lessonPath}`;
  const revision = location.endsWith(suffix) ? location.slice(0, -suffix.length) : '';
  if (!/^[^/]+(?:\/[^/]+)*$/.test(revision)) return { blob: SOURCE_BLOB, raw: SOURCE_RAW };
  return { blob: `https://github.com/${match[1]}/${match[2]}/blob/${revision}/`, raw: `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${revision}/` };
}

function absoluteLinks(markdown, lessonPath, { blob, raw }) {
  const base = `${blob}${lessonPath}/docs/en.md`;
  let fence = null;
  return markdown.split('\n').map(function (line) {
    const open = /^\s*(`{3,}|~{3,})/.exec(line);
    if (open && !fence) { fence = open[1]; return line; }
    if (open && fence && open[1][0] === fence[0] && open[1].length >= fence.length) { fence = null; return line; }
    if (fence) return line;
    return line.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g, function (match, image, label, target, title) {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target)) return match;
      try {
        const url = new URL(target, base).href;
        return `${image}[${label}](${image ? url.replace(blob, raw) : url}${title})`;
      } catch (_) {
        return match;
      }
    });
  }).join('\n');
}

function certificationDisclaimer(entry) {
  const context = entry && entry.context;
  return context && context.kind === 'certification' && typeof context.disclaimer === 'string' ? context.disclaimer.trim() : '';
}

function servedMarkdown(markdown, entry, lessonPath, page, context, disclaimer = '') {
  const lines = [AGENT_DIRECTIVE_MARKDOWN, '', `${context}${disclaimer ? `. ${disclaimer}` : ''}  `, `Canonical page: ${page.canonical}`];
  return withMarkdownDirective(absoluteLinks(markdown, lessonPath, sourceBases(entry, lessonPath))).replace(AGENT_DIRECTIVE_MARKDOWN, lines.join('\n'));
}

function validLessonPath(value) {
  if (!value || value.includes('..') || value.includes('\\') || value.includes('\0')) return false;
  return /^(?:phases\/[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*|certifications\/[a-z0-9][a-z0-9-]*\/lessons\/[a-z0-9][a-z0-9-]*)$/.test(value);
}

function validTrackId(value) {
  return /^[a-z0-9][a-z0-9-]*$/.test(value || '');
}

function validLanguageCode(value) {
  return /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(value || '');
}

function listedValue(values, value) {
  return Array.isArray(values) && values.includes(value);
}

function replaceMarkedRegion(template, start, end, content) {
  const startIndex = template.indexOf(start);
  const endIndex = template.indexOf(end);
  if (
    startIndex < 0 ||
    endIndex < startIndex ||
    template.indexOf(start, startIndex + start.length) >= 0 ||
    template.indexOf(end, endIndex + end.length) >= 0
  ) {
    throw new Error('template-markers');
  }
  const bodyStart = startIndex + start.length;
  return `${template.slice(0, bodyStart)}\n${content}\n  ${template.slice(endIndex)}`;
}

function contextLabel(context) {
  if (!context || typeof context !== 'object') return 'AI Engineering from Scratch';
  if (context.kind === 'course' && context.phaseName) {
    return context.phaseId == null ? context.phaseName : phaseLabel(context.phaseId, context.phaseName);
  }
  if (context.kind === 'certification') return context.programName || 'Independent certification preparation';
  return 'AI Engineering from Scratch';
}

function lessonHeading(entry, manifest) {
  const lessons = manifest && manifest.lessons && typeof manifest.lessons === 'object'
    ? Object.values(manifest.lessons)
    : [];
  const matchingTitles = lessons.filter(function (candidate) {
    return candidate && candidate.title === entry.title;
  });
  if (matchingTitles.length < 2) return entry.title;

  const label = contextLabel(entry.context).replace(/^Phase \d+: /, '');
  const sameLabelCount = matchingTitles.filter(function (candidate) {
    return contextLabel(candidate.context).replace(/^Phase \d+: /, '') === label;
  }).length;
  if (sameLabelCount === 1) return `${entry.title} - ${label}`;

  const seoHeading = String(entry.seoTitle || '').replace(/ - AI Engineering from Scratch$/, '');
  if (seoHeading && seoHeading !== entry.title) return seoHeading;
  return `${entry.title} - ${entry.path}`;
}

function lessonReference(ref) {
  if (!ref || typeof ref !== 'object' || !validLessonPath(ref.path)) return null;
  return {
    path: ref.path,
    title: String(ref.title || ref.path.split('/').pop().replace(/^\d+-/, '').replace(/-/g, ' ')),
  };
}

function lessonAlternates(entry, lessonPath) {
  if (!entry.context || entry.context.kind !== 'course') return [];
  const english = lessonUrl(lessonPath);
  return [{ lang: 'en', href: english }, { lang: 'x-default', href: english }]
    .concat(translationsOf(entry).filter(isIndexedLanguage).map(lang => ({ lang, href: lessonUrl(lessonPath, lang) })));
}

function pageInfo(entry, lessonPath, heading, lang, markdown) {
  const alternates = lessonAlternates(entry, lessonPath);
  const hub = phaseHubPath(lessonPath);
  if (lang === 'en') {
    return {
      lang,
      heading,
      title: entry.seoTitle || `${entry.title} - AI Engineering from Scratch`,
      description: entry.description || entry.excerpt || 'A lesson from the AI Engineering from Scratch curriculum.',
      canonical: lessonUrl(lessonPath),
      alternates,
      hub,
    };
  }
  const document = lessonDocumentSeo(markdown, entry.title);
  const translatedHeading = document.title + (heading.startsWith(entry.title) ? heading.slice(entry.title.length) : '');
  return {
    lang,
    heading: translatedHeading,
    title: seoTitleFor(translatedHeading),
    description: document.description,
    canonical: lessonUrl(lessonPath, lang),
    original: lessonUrl(lessonPath),
    alternates,
    hub,
  };
}

function lessonHead(entry, page) {
  const { canonical, title, description, heading } = page;
  const courseName = contextLabel(entry.context);
  const certification = Boolean(entry.context && entry.context.kind === 'certification');
  let breadcrumbParent = { name: 'Course catalog', url: `${ORIGIN}/catalog` };
  if (certification) breadcrumbParent = { name: 'Certifications', url: `${ORIGIN}/certifications` };
  else if (page.hub) breadcrumbParent = { name: courseName, url: ORIGIN + page.hub };
  let coursePage = ORIGIN;
  if (certification) coursePage = `${ORIGIN}/certifications`;
  else if (page.hub) coursePage = ORIGIN + page.hub;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        name: heading,
        headline: heading,
        description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: page.lang,
        ...(page.original ? { translationOfWork: { '@type': 'LearningResource', url: page.original } } : {}),
        isAccessibleForFree: true,
        ...(entry.learningResourceType ? { learningResourceType: entry.learningResourceType } : {}),
        ...(entry.timeRequired ? { timeRequired: entry.timeRequired } : {}),
        ...(page.lang === 'en' && /^\d{4}-\d{2}-\d{2}$/.test(entry.dateModified || '') ? { dateModified: entry.dateModified } : {}),
        ...(entry.teaches && page.lang === 'en' ? { teaches: entry.teaches } : {}),
        isPartOf: {
          '@type': 'Course',
          name: courseName,
          url: coursePage,
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: ORIGIN },
          { '@type': 'ListItem', position: 2, name: breadcrumbParent.name, item: breadcrumbParent.url },
          { '@type': 'ListItem', position: 3, name: heading, item: canonical },
        ],
      },
    ],
  };

  const card = lessonCard(entry, page.lang);
  return [
    `  <title>${escapeHtml(title)}</title>`,
    `  <meta name="description" content="${escapeHtml(description)}">`,
    `  <link rel="canonical" href="${escapeHtml(canonical)}">`,
    page.lang !== 'en' && !isIndexedLanguage(page.lang) ? '  <meta name="robots" content="noindex">' : '',
    `  <meta property="og:title" content="${escapeHtml(title)}">`,
    `  <meta property="og:description" content="${escapeHtml(description)}">`,
    ...cardTags(cardUrl('lesson', entry.path, card, page.lang), card).map(tag => `  ${tag}`),
    `  <meta property="og:url" content="${escapeHtml(canonical)}">`,
    OG_LOCALES[page.lang] ? `  <meta property="og:locale" content="${escapeHtml(OG_LOCALES[page.lang])}">` : '',
    '  <meta property="og:type" content="article">',
    `  <meta name="twitter:title" content="${escapeHtml(title)}">`,
    `  <meta name="twitter:description" content="${escapeHtml(description)}">`,
    `  <script type="application/ld+json" id="lessonJsonLd">${jsonForHtml(jsonLd)}</script>`,
  ].concat(page.alternates.map(alternate => `  <link rel="alternate" hreflang="${escapeHtml(alternate.lang)}" href="${escapeHtml(alternate.href)}">`)).filter(Boolean).join('\n');
}

function lessonHref(ref, contextParams) {
  const params = new URLSearchParams();
  const cleanPath = lessonCleanPath(ref.path);
  if (!cleanPath) params.set('path', ref.path);
  for (const name of ['track', 'fromTrack', 'learningPath', 'lang']) {
    if (contextParams && contextParams[name]) params.set(name, contextParams[name]);
  }
  const query = params.toString().replace(/&/g, '&amp;');
  return `${cleanPath || '/lesson'}${query ? `?${query}` : ''}`;
}

function readEnglishMarkdown(assets, lessonPath) {
  if (typeof assets.readMarkdown !== 'function') return null;
  try {
    const markdown = assets.readMarkdown(lessonPath);
    return markdown.trim() ? markdown : null;
  } catch (_) {
    return null;
  }
}

function readLessonCode(assets, lessonPath) {
  if (typeof assets.readCode !== 'function') return null;
  try {
    const blocks = assets.readCode(lessonPath);
    return blocks && typeof blocks === 'object' ? blocks : null;
  } catch (_) {
    return null;
  }
}

function renderBody(markdown, heading, blocks) {
  if (!markdown) return null;
  return { markdown, html: `<h1>${escapeHtml(heading)}</h1>` + parseMd(markdown, { renderCode: prerenderedCode(blocks) }).replace(/<h1 id="[^"]*">[\s\S]*?<\/h1>/, '') };
}

function languageLinks(page, lessonPath, contextParams) {
  const languages = page.alternates.map(alternate => alternate.lang).filter(lang => lang !== 'x-default');
  if (languages.length && !languages.includes(page.lang)) languages.push(page.lang);
  if (languages.length < 2) return '';
  return `          <nav class="lesson-languages" aria-label="Read this lesson in another language">${languages.map(lang => {
    const href = lessonHref({ path: lessonPath }, Object.assign({}, contextParams, { lang: lang === 'en' ? '' : lang }));
    const current = lang === page.lang ? ' aria-current="page"' : '';
    return `<a href="${href}" hreflang="${escapeHtml(lang)}" lang="${escapeHtml(lang)}"${current}>${escapeHtml(NATIVE_NAMES[lang] || lang)}</a>`;
  }).join(' ')}</nav>`;
}

function lessonFallback(entry, lessonPath, contextParams, page, body) {
  const heading = page.heading;
  const trackId = contextParams && contextParams.track;
  const trackNavigation = trackId && entry.navigationByTrack && entry.navigationByTrack[trackId];
  const navigation = trackNavigation || entry;
  const previous = lessonReference(navigation.previous);
  const next = lessonReference(navigation.next);
  const context = contextLabel(entry.context);
  const sourceUrl = typeof entry.sourceUrl === 'string' && /^https:\/\/github\.com\/[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+\/(?:tree|blob)\/[^/?#]+\//.test(entry.sourceUrl)
    ? entry.sourceUrl
    : '';
  const links = [];
  if (previous) links.push(`<a class="lesson-nav-btn prev" href="${lessonHref(previous, contextParams)}"><span class="nav-label">&larr; Previous</span><span class="nav-title">${escapeHtml(previous.title)}</span></a>`);
  if (next) links.push(`<a class="lesson-nav-btn next" href="${lessonHref(next, contextParams)}"><span class="nav-label">Next &rarr;</span><span class="nav-title">${escapeHtml(next.title)}</span></a>`);
  const excerpt = entry.excerpt || entry.description;
  const certification = entry.context && entry.context.kind === 'certification';
  const disclaimer = certificationDisclaimer(entry);
  const summary = body ? [body.html] : [
    `          <h1>${escapeHtml(heading)}</h1>`,
    excerpt ? `          <p class="motto">${escapeHtml(excerpt)}</p>` : '',
    entry.description && entry.description !== excerpt ? `          <p>${escapeHtml(entry.description)}</p>` : '',
  ];
  const embedded = body && !certification
    ? `        <script type="application/json" id="lessonMarkdown">${jsonForHtml({ path: lessonPath, lang: page.lang, markdown: body.markdown })}</script>`
    : '';

  return [
    '        <article class="lesson-article lesson-seo-fallback" data-server-rendered="true">',
    `          <p class="lesson-meta-tag">${escapeHtml(context)}</p>`,
    disclaimer ? `          <aside class="cert-notice lesson-cert-notice" aria-label="Independent certification preparation"><strong>Independent preparation</strong><p>${escapeHtml(disclaimer)}</p></aside>` : '',
    ...summary,
    `          <p data-markdown-ignore>This free lesson is part of the AI Engineering from Scratch curriculum. Read the full explanation, run the lesson code, and verify the result in the interactive reader or from the repository source.</p>`,
    '          <p data-markdown-ignore><a href="/catalog">Browse the complete course catalog</a>' + (sourceUrl ? ` or <a href="${escapeHtml(sourceUrl)}">open this lesson on GitHub</a>` : '') + '.</p>',
    languageLinks(page, lessonPath, contextParams),
    links.length ? `          <nav class="lesson-nav-bottom" aria-label="Lesson navigation">${links.join('')}</nav>` : '',
    '        </article>',
    embedded,
  ].filter(Boolean).join('\n');
}

function mappedLinks(lessonPath, map, pattern, label = 'title') {
  const list = map && Object.prototype.hasOwnProperty.call(map, lessonPath) && Array.isArray(map[lessonPath]) ? map[lessonPath] : [];
  return list
    .filter(item => item && typeof item[label] === 'string' && pattern.test(item.href || ''))
    .slice(0, MAX_HUB_LINKS)
    .map(item => `<a href="${escapeHtml(item.href)}">${escapeHtml(item[label])}</a>`);
}

function sheetLinks(lessonPath, sheets) {
  const links = mappedLinks(lessonPath, sheets, /^\/cheatsheets\/[a-z0-9-]+$/);
  return links.length ? `        <p class="lesson-hub-terms"><span>Cheat sheets:</span> ${links.join(', ')}</p>` : '';
}

function practiceLinks(lessonPath, practice) {
  const links = mappedLinks(lessonPath, practice, /^\/practice\/[a-z0-9-]+$/);
  return links.length ? `        <p class="lesson-hub-terms lesson-practice"><span>Practice this:</span> ${links.join(', ')}</p>` : '';
}

function interviewLinks(lessonPath, interviews) {
  const links = mappedLinks(lessonPath, interviews, /^\/interviews\/[a-z0-9-]+\/[a-z0-9-]+$/);
  return links.length ? `        <p class="lesson-hub-terms lesson-interviews"><span>Interview questions:</span> ${links.join(', ')}</p>` : '';
}

function comparisonLinks(lessonPath, comparisons) {
  const links = mappedLinks(lessonPath, comparisons, /^\/compare\/[a-z0-9-]+$/).slice(0, MAX_COMPARISON_LINKS);
  return links.length ? `        <p class="lesson-hub-terms lesson-comparisons"><span>Comparisons:</span> ${links.join(', ')}</p>` : '';
}

function lessonHubLinks(entry, page, lessonTerms, sheets, practice, interviews, comparisons) {
  if (!page.hub || page.lang !== 'en') return '';
  const links = mappedLinks(entry.path, lessonTerms, /^\/glossary[/#][a-z0-9-]+$/, 'term');
  return [
    '      <nav class="lesson-hub-links" aria-label="Phase and glossary links">',
    `        <ol class="lesson-hub-trail"><li><a href="/">Home</a></li><li><a href="${escapeHtml(page.hub)}">${escapeHtml(contextLabel(entry.context))}</a></li><li aria-current="page">${escapeHtml(page.heading)}</li></ol>`,
    links.length ? `        <p class="lesson-hub-terms"><span>Terms in this lesson:</span> ${links.join(', ')}</p>` : '',
    sheetLinks(entry.path, sheets),
    practiceLinks(entry.path, practice),
    interviewLinks(entry.path, interviews),
    comparisonLinks(entry.path, comparisons),
    '      </nav>',
  ].filter(Boolean).join('\n');
}

function errorPage(title, message) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><title>${escapeHtml(title)} - AI Engineering from Scratch</title></head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><nav aria-label="Recovery links"><ul><li><a href="/catalog.html">Course catalog</a></li><li><a href="/sitemap.xml">Sitemap</a></li><li><a href="/llms.txt">Agent curriculum index</a></li></ul></nav></main></body></html>`;
}

function send(res, method, status, body, cacheControl, type = 'text/html') {
  const payload = String(body || '');
  res.statusCode = status;
  res.setHeader('Content-Type', `${type}; charset=utf-8`);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Length', String(Buffer.byteLength(payload)));
  res.end(method === 'HEAD' ? '' : payload);
}

function normalizedLessonLocation(req, lessonPath, entry, assets, cleanRequest) {
  const params = new URLSearchParams();
  const cleanPath = lessonCleanPath(lessonPath);
  const certificationLesson = /^certifications\/[a-z0-9][a-z0-9-]*\/lessons\//.test(lessonPath);
  const navigationByTrack = entry.navigationByTrack && typeof entry.navigationByTrack === 'object'
    ? entry.navigationByTrack
    : {};
  const suffix = markdownSuffix(req);
  let needsRedirect = hasQuery(req, 'legacy') || Array.from(queryNames(req)).some(function (name) {
    if (name === 'format') return !suffix;
    return !LESSON_QUERY_NAMES.has(name) && !(cleanRequest && CLEAN_QUERY_NAMES.includes(name));
  });
  if (cleanPath && !cleanRequest) needsRedirect = true;
  params.set('path', lessonPath);

  if (certificationLesson && hasQuery(req, 'track')) {
    const track = queryValue(req, 'track');
    if (validTrackId(track) && Object.prototype.hasOwnProperty.call(navigationByTrack, track)) {
      params.set('track', track);
    } else {
      needsRedirect = true;
    }
  } else if (hasQuery(req, 'track')) {
    needsRedirect = true;
  }

  let hasNavigationContext = params.has('track');
  if (!certificationLesson && hasQuery(req, 'learningPath')) {
    const requestedLearningPath = queryValue(req, 'learningPath');
    const learningPath = LEARNING_PATH_ALIASES[requestedLearningPath] || requestedLearningPath;
    if (validTrackId(learningPath) && listedValue(entry.learningPathIds, learningPath)) {
      params.set('learningPath', learningPath);
      hasNavigationContext = true;
      if (learningPath !== requestedLearningPath) needsRedirect = true;
    } else {
      needsRedirect = true;
    }
  } else if (certificationLesson && hasQuery(req, 'learningPath')) {
    needsRedirect = true;
  }

  if (!certificationLesson && hasQuery(req, 'fromTrack')) {
    const fromTrack = queryValue(req, 'fromTrack');
    if (!hasNavigationContext && validTrackId(fromTrack) && listedValue(entry.fromTrackIds, fromTrack)) {
      params.set('fromTrack', fromTrack);
      hasNavigationContext = true;
    } else {
      needsRedirect = true;
    }
  } else if (certificationLesson && hasQuery(req, 'fromTrack')) {
    needsRedirect = true;
  }

  if (hasQuery(req, 'lang')) {
    const lang = queryValue(req, 'lang');
    if (!certificationLesson && lang !== 'en' && validLanguageCode(lang) && listedValue(assets.languageCodes, lang)) {
      params.set('lang', lang);
    } else {
      needsRedirect = true;
    }
  }

  if (hasQuery(req, 'playground')) {
    if (queryValue(req, 'playground') === '1') params.set('playground', '1');
    else needsRedirect = true;
  }

  if (hasQuery(req, 'ttsTest')) {
    if (isLocalRequest(req) && queryValue(req, 'ttsTest') === 'silent') {
      params.set('ttsTest', 'silent');
    } else {
      needsRedirect = true;
    }
  }

  const context = new URLSearchParams(params);
  context.delete('path');
  const contextQuery = context.toString();
  const requestQuery = rawUrlQuery(req);
  if (cleanRequest) {
    if (requestQuery !== null && withoutCleanNames(requestQuery) !== contextQuery) needsRedirect = true;
  } else if (requestQuery !== null && requestQuery.split('&').filter(function (part) { return !suffix || part !== `format=${MARKDOWN_FORMAT}`; }).join('&') !== params.toString()) {
    needsRedirect = true;
  }

  const extension = suffix ? '.md' : '';
  return {
    location: cleanPath ? `${cleanPath}${extension}${contextQuery ? `?${contextQuery}` : ''}` : `/lesson${extension}?${params.toString()}`,
    needsRedirect,
    params,
  };
}

function sendRedirect(res, method, location) {
  res.setHeader('Location', location);
  send(res, method, 308, '', PAGE_CACHE);
}

function localizedTemplate(template, lang) {
  if (lang === 'en') return template;
  if ((template.match(/<html lang="en"/g) || []).length !== 1) throw new Error('template-html-lang');
  return template.replace('<html lang="en"', `<html lang="${escapeHtml(lang)}" dir="${RTL_LANGUAGES.has(lang) ? 'rtl' : 'ltr'}"`);
}

function sendError(req, res, status, code, title, detail) {
  pageError(req, res, { status, code, title, detail, html: errorPage(title, detail), type: markdownSuffix(req) ? 'text/markdown' : undefined });
}

function sendUnavailable(req, res) {
  sendError(req, res, 500, 'content_unavailable', 'Lesson page unavailable', 'The lesson page could not be assembled. Continue from the course catalog while this page is restored.');
}

function createHandler(options) {
  const loadAssets = options && typeof options.loadAssets === 'function'
    ? options.loadAssets
    : loadProductionAssets;
  const readTranslation = options && typeof options.readTranslation === 'function'
    ? options.readTranslation
    : readTranslationFromSource;
  return function lessonHandler(req, res) {
    const method = String(req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      sendError(req, res, 405, 'method_not_allowed', 'Method not allowed', 'Use GET or HEAD for lesson pages.');
      return;
    }

    const cleanRequest = cleanRequestPath(req);
    const queryPath = queryValue(req, 'path');
    const suffix = markdownSuffix(req);
    if (suffix) res.setHeader('X-Robots-Tag', 'noindex');
    const notFound = function (message) {
      sendError(req, res, 404, 'resource_not_found', 'Lesson not found', message);
    };
    if (!cleanRequest && !validLessonPath(queryPath)) {
      notFound('This lesson path does not exist. Use the catalog, sitemap, or agent curriculum index to continue.');
      return;
    }
    try {
      const assets = loadAssets();
      const template = assets && assets.template;
      const manifest = assets && assets.manifest;
      if (typeof template !== 'string') throw new Error('template-shape');
      if (!manifest || !manifest.lessons || typeof manifest.lessons !== 'object') throw new Error('manifest-shape');
      const lessonPath = cleanRequest ? lessonPathForCleanPath(manifest, cleanRequest) : queryPath;
      const entry = Object.prototype.hasOwnProperty.call(manifest.lessons, lessonPath)
        ? manifest.lessons[lessonPath]
        : null;
      if (!entry || entry.path !== lessonPath || !entry.title) {
        notFound('This lesson path is not part of the current curriculum. Use the catalog, sitemap, or agent curriculum index to continue.');
        return;
      }
      const normalized = normalizedLessonLocation(req, lessonPath, entry, assets, Boolean(cleanRequest));
      if (normalized.needsRedirect) {
        res.setHeader('Location', normalized.location);
        send(res, method, 308, '', PAGE_CACHE);
        return;
      }
      const contextParams = {};
      for (const name of ['track', 'fromTrack', 'learningPath', 'lang']) {
        if (normalized.params.has(name)) contextParams[name] = normalized.params.get(name);
      }
      const heading = lessonHeading(entry, manifest);
      const english = readEnglishMarkdown(assets, lessonPath);
      const accept = req.headers && req.headers.accept;
      const markdownRequested = suffix || representation(accept) === 'text/markdown';
      const jsonRequested = !suffix && prefersJson(accept);
      const respond = function (markdown, servedLang, cacheControl) {
        if ((jsonRequested || markdownRequested) && markdown) {
          const page = pageInfo(entry, lessonPath, heading, servedLang, markdown);
          const served = servedMarkdown(markdown, entry, lessonPath, page, contextLabel(entry.context), certificationDisclaimer(entry));
          res.setHeader('Vary', 'Accept, Accept-Encoding');
          res.setHeader('Content-Language', servedLang);
          if (jsonRequested) {
            send(res, method, 200, JSON.stringify({
              path: lessonPath,
              kind: 'lesson',
              title: page.heading,
              description: page.description,
              url: page.canonical,
              sourceUrl: entry.sourceUrl || `${SOURCE_BLOB}${lessonPath}`,
              lang: servedLang,
              markdown: served,
            }) + '\n', cacheControl, 'application/json');
            return;
          }
          if (suffix) res.setHeader('Link', `<${page.canonical}>; rel="alternate"; type="text/html"`);
          send(res, method, 200, served, cacheControl, 'text/markdown');
          return;
        }
        if ((markdownRequested || jsonRequested) && (suffix || !quality(accept, 'text/html'))) {
          res.setHeader('Vary', 'Accept, Accept-Encoding');
          problem({ method }, res, 406, 'representation_not_supported', 'This lesson has no Markdown source. Request text/html.');
          return;
        }
        const page = pageInfo(entry, lessonPath, heading, servedLang, markdown);
        const body = renderBody(markdown, page.heading, readLessonCode(assets, lessonPath));
        let html = replaceMarkedRegion(localizedTemplate(template, servedLang), SEO_START, SEO_END, lessonHead(entry, page));
        html = replaceMarkedRegion(html, FALLBACK_START, FALLBACK_END, lessonFallback(entry, lessonPath, contextParams, page, body));
        html = replaceMarkedRegion(html, HUBS_START, HUBS_END, lessonHubLinks(entry, page, assets.lessonTerms, assets.cheatsheets, assets.practice, assets.interviews, assets.comparisons));
        if (cleanRequest) html = html.replace('<head>', `<head>\n  <base href="/">\n  <meta name="aifs-lesson-path" content="${escapeHtml(lessonPath)}">`);
        res.setHeader('Vary', 'Accept, Accept-Encoding');
        res.setHeader('Content-Language', servedLang);
        send(res, method, 200, html, cacheControl);
      };
      const lang = contextParams.lang;
      if (!translationsOf(entry).includes(lang)) {
        respond(english, 'en', PAGE_CACHE);
        return;
      }
      return Promise.resolve()
        .then(function () { return readTranslation(lang, lessonPath); })
        .catch(function () { return null; })
        .then(function (result) {
          const markdown = result && typeof result === 'object' ? result.markdown : result;
          if (typeof markdown === 'string' && markdown.trim() && markdown !== english) respond(markdown, lang, result.stale ? RETRY_CACHE : TRANSLATED_CACHE);
          else respond(english, 'en', RETRY_CACHE);
        })
        .catch(function () { sendUnavailable(req, res); });
    } catch (_) {
      sendUnavailable(req, res);
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.validLessonPath = validLessonPath;
module.exports.validTrackId = validTrackId;
module.exports.lessonHeading = lessonHeading;
module.exports.loadProductionAssets = loadProductionAssets;
