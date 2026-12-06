const fs = require('fs');
const path = require('path');
const { cardTags, cardUrl, trackCard } = require('../lib/og-cards');
const { representation, pageError } = require('../lib/agent-http');
const { withMarkdownDirective } = require('../lib/agent-directive');
const { documentMarkdown } = require('../lib/html-markdown');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const SEO_START = '<!-- AIFS:CERTIFICATION-SEO:START -->';
const SEO_END = '<!-- AIFS:CERTIFICATION-SEO:END -->';
const FALLBACK_START = '<!-- AIFS:CERTIFICATION-FALLBACK:START -->';
const FALLBACK_END = '<!-- AIFS:CERTIFICATION-FALLBACK:END -->';
const CERTIFICATION_QUERY_NAMES = new Set(['id', 'track', 'legacy']);

let productionAssets;

function loadProductionAssets() {
  if (!productionAssets) {
    productionAssets = {
      template: fs.readFileSync(path.join(__dirname, '..', 'site', 'certification.html'), 'utf8'),
      manifest: JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'certification-seo.json'), 'utf8')),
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

function markdownSuffix(req) {
  let pathname = '';
  try { pathname = new URL(req.url || '/', 'http://localhost').pathname; } catch (_) {}
  return /\.md$/.test(pathname) || queryValue(req, 'format') === 'md';
}

function hasUnknownQuery(req) {
  const suffix = markdownSuffix(req);
  return Array.from(queryNames(req)).some(function (name) {
    return !CERTIFICATION_QUERY_NAMES.has(name) && !(suffix && name === 'format');
  });
}

function validTrackId(value) {
  if (!value || value.includes('..') || value.includes('\\') || value.includes('\0')) return false;
  return /^[a-z0-9][a-z0-9._-]*$/i.test(value);
}

function trackAliases(entry) {
  if (!entry || typeof entry !== 'object') return [];
  const aliases = [entry.id, entry.slug, entry.examCode];
  if (typeof entry.id === 'string' && entry.id.startsWith('claude-')) {
    aliases.push(entry.id.slice('claude-'.length));
  }
  return aliases.filter(Boolean).map(function (value) { return String(value).toLowerCase(); });
}

function resolveTrack(tracks, requestedId) {
  if (!tracks || typeof tracks !== 'object' || !validTrackId(requestedId)) return null;
  const normalized = requestedId.toLowerCase();
  return Object.values(tracks).find(function (entry) {
    return trackAliases(entry).includes(normalized);
  }) || null;
}

function canonicalForTrack(trackId) {
  return `${ORIGIN}/certification?id=${encodeURIComponent(trackId)}`;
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
  return `${template.slice(0, bodyStart)}\n${content}\n      ${template.slice(endIndex)}`;
}

function trackLessons(entry) {
  if (!Array.isArray(entry.lessons)) return [];
  return entry.lessons.filter(function (lesson) {
    return lesson && typeof lesson === 'object' && lesson.path && lesson.title;
  });
}

function certificationHead(entry, trackId) {
  const canonical = canonicalForTrack(trackId);
  const title = entry.seoTitle || `${entry.title} - AI Engineering from Scratch`;
  const description = entry.description || entry.excerpt || 'Free, independent certification preparation with ordered lessons and original practice.';
  const card = trackCard(entry);
  const course = {
    '@type': 'Course',
    name: entry.title,
    description,
    url: canonical,
    inLanguage: 'en',
    isAccessibleForFree: true,
  };
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      course,
      {
        '@type': 'CollectionPage',
        name: entry.title,
        description,
        url: canonical,
        mainEntity: course,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: ORIGIN },
          { '@type': 'ListItem', position: 2, name: 'Certifications', item: `${ORIGIN}/certifications` },
          { '@type': 'ListItem', position: 3, name: entry.title, item: canonical },
        ],
      },
    ],
  };

  return [
    `  <title>${escapeHtml(title)}</title>`,
    `  <meta name="description" content="${escapeHtml(description)}">`,
    `  <link rel="canonical" href="${escapeHtml(canonical)}">`,
    `  <meta property="og:title" content="${escapeHtml(title)}">`,
    `  <meta property="og:description" content="${escapeHtml(description)}">`,
    ...cardTags(cardUrl('track', trackId, card), card).map(tag => `  ${tag}`),
    `  <meta property="og:url" content="${escapeHtml(canonical)}">`,
    '  <meta property="og:type" content="website">',
    `  <meta name="twitter:title" content="${escapeHtml(title)}">`,
    `  <meta name="twitter:description" content="${escapeHtml(description)}">`,
    `  <script type="application/ld+json" id="certificationJsonLd">${jsonForHtml(jsonLd)}</script>`,
  ].join('\n');
}

function trackLessonHref(lesson, trackId) {
  const params = new URLSearchParams();
  params.set('path', lesson.path);
  params.set(
    /^certifications\/[a-z0-9][a-z0-9-]*\/lessons\//.test(lesson.path) ? 'track' : 'fromTrack',
    trackId
  );
  return `/lesson?${params.toString()}`;
}

function fillMount(html, id, content) {
  if (!content) return html;
  return html.replace(new RegExp(`(<div\\b[^>]*\\bid="${id}"[^>]*>)</div>`), function (_, open) {
    return `${open}${content}</div>`;
  });
}

function domainsHtml(entry) {
  const domains = Array.isArray(entry.domains) ? entry.domains : [];
  return domains.map(function (domain) {
    const objectives = Array.isArray(domain.objectives) ? domain.objectives : [];
    const weight = domain.weight != null ? `${domain.weight}%` : 'Core';
    return `<h3>${escapeHtml(domain.name || domain.id)} (${escapeHtml(weight)})</h3>${objectives.length ? `<ul>${objectives.map(function (objective) { return `<li>${escapeHtml(objective)}</li>`; }).join('')}</ul>` : ''}`;
  }).join('');
}

function assessmentsHtml(entry) {
  const assessments = Array.isArray(entry.assessments) ? entry.assessments : [];
  return assessments.map(function (assessment) {
    const facts = [assessment.kind, assessment.questionCount ? `${assessment.questionCount} questions` : '', assessment.timeLimitMinutes ? `${assessment.timeLimitMinutes} minutes` : ''].filter(Boolean).join(' · ');
    const href = `/assessment?id=${encodeURIComponent(assessment.id)}`;
    return `<h3><a href="${escapeHtml(href)}">${escapeHtml(assessment.title || 'Practice assessment')}</a></h3>${facts ? `<p>${escapeHtml(facts)}</p>` : ''}${assessment.summary ? `<p>${escapeHtml(assessment.summary)}</p>` : ''}`;
  }).join('');
}

function studyPlansHtml(entry) {
  const plans = Array.isArray(entry.studyPlans) ? entry.studyPlans : [];
  return plans.map(function (plan) {
    const facts = [plan.durationDays ? `${plan.durationDays} days` : '', plan.hoursPerWeek ? `${plan.hoursPerWeek} hours per week` : ''].filter(Boolean).join(' · ');
    const milestones = Array.isArray(plan.milestones) ? plan.milestones : [];
    return `<h3>${escapeHtml(plan.label || plan.id || 'Study plan')}</h3>${facts ? `<p>${escapeHtml(facts)}</p>` : ''}${milestones.length ? `<ul>${milestones.map(function (step) { return `<li>${escapeHtml(step)}</li>`; }).join('')}</ul>` : ''}`;
  }).join('');
}

function certificationMarkdown(entry, trackId, html) {
  const lessons = trackLessons(entry);
  const footer = `[All certifications](${ORIGIN}/certifications) | [Curriculum index](${ORIGIN}/llms.txt)`;
  let filled = fillMount(html, 'trackDomains', domainsHtml(entry));
  filled = fillMount(filled, 'trackAssessments', assessmentsHtml(entry));
  filled = fillMount(filled, 'trackStudyPlans', studyPlansHtml(entry));
  const page = documentMarkdown(filled, canonicalForTrack(trackId), { title: entry.title }).replace(/\n\[Curriculum index\]\([^)]*\)\n$/, '');
  const list = lessons.map(function (lesson, index) {
    return `${index + 1}. [${lesson.title}](${ORIGIN}${trackLessonHref(lesson, trackId)})`;
  });
  return withMarkdownDirective([page, ...(list.length ? ['## All lessons in this path', '', ...list, ''] : []), footer, ''].join('\n'));
}

function certificationFallback(entry, trackId) {
  const lessons = trackLessons(entry);
  const visibleLessons = lessons.slice(0, 12);
  const lessonItems = visibleLessons.map(function (lesson) {
    const href = trackLessonHref(lesson, trackId);
    return `<li><a href="${escapeHtml(href)}">${escapeHtml(lesson.title)}</a></li>`;
  }).join('');
  const remaining = lessons.length - visibleLessons.length;
  const excerpt = entry.excerpt || entry.description;

  return [
    '      <div class="cert-track-not-found-copy cert-seo-fallback" data-server-rendered="true">',
    '        <div class="cert-eyebrow">INDEPENDENT CERTIFICATION PREPARATION</div>',
    `        <h1>${escapeHtml(entry.title)}</h1>`,
    excerpt ? `        <p class="cert-track-summary">${escapeHtml(excerpt)}</p>` : '',
    entry.description && entry.description !== excerpt ? `        <p>${escapeHtml(entry.description)}</p>` : '',
    `        <p>This free community study path organizes ${lessons.length} practical lessons in a deliberate order, then connects them to original diagnostics and practice. It does not issue a credential or reproduce protected exam questions.</p>`,
    lessonItems ? `        <h2 data-markdown-ignore>Lessons in this path</h2><ol data-markdown-ignore>${lessonItems}</ol>` : '',
    remaining > 0 ? `        <p data-markdown-ignore>${remaining} more lessons continue in the interactive track.</p>` : '',
    `        <div class="cert-track-hero-actions" data-markdown-ignore><a class="cert-action" href="/certifications">All certifications</a><a class="cert-action secondary" href="${escapeHtml(canonicalForTrack(trackId))}">Open interactive track</a></div>`,
    '      </div>',
  ].filter(Boolean).join('\n');
}

function errorPage(title, message) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><title>${escapeHtml(title)} - AI Engineering from Scratch</title></head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><nav aria-label="Recovery links"><ul><li><a href="/certifications.html">Certification paths</a></li><li><a href="/catalog.html">Course catalog</a></li><li><a href="/sitemap.xml">Sitemap</a></li><li><a href="/llms.txt">Agent curriculum index</a></li></ul></nav></main></body></html>`;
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

function sendError(req, res, status, code, title, detail) {
  pageError(req, res, { status, code, title, detail, html: errorPage(title, detail), type: markdownSuffix(req) ? 'text/markdown' : undefined });
}

function sendRedirect(res, method, trackId, suffix) {
  res.setHeader('Location', `/certification${suffix ? '.md' : ''}?id=${encodeURIComponent(trackId)}`);
  send(res, method, 308, '', 'public, max-age=0, s-maxage=86400, must-revalidate');
}

function createHandler(options) {
  const loadAssets = options && typeof options.loadAssets === 'function'
    ? options.loadAssets
    : loadProductionAssets;
  return function certificationHandler(req, res) {
    const method = String(req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      sendError(req, res, 405, 'method_not_allowed', 'Method not allowed', 'Use GET or HEAD for certification pages.');
      return;
    }

    const requestedId = queryValue(req, 'id') || queryValue(req, 'track');
    const suffix = markdownSuffix(req);
    const markdownRequested = suffix || representation(req.headers && req.headers.accept) === 'text/markdown';
    res.setHeader('Vary', 'Accept, Accept-Encoding');
    if (suffix) res.setHeader('X-Robots-Tag', 'noindex');
    const notFound = function (message) {
      sendError(req, res, 404, 'resource_not_found', 'Certification track not found', message);
    };
    if (!validTrackId(requestedId)) {
      notFound('This track ID does not exist. Use the certification index, sitemap, or course catalog to continue.');
      return;
    }

    try {
      const assets = loadAssets();
      const template = assets && assets.template;
      const manifest = assets && assets.manifest;
      if (typeof template !== 'string') throw new Error('template-shape');
      if (!manifest || !manifest.tracks || typeof manifest.tracks !== 'object') throw new Error('manifest-shape');
      const entry = resolveTrack(manifest.tracks, requestedId);
      if (!entry || !entry.id || !entry.title) {
        notFound('This track ID is not part of the current certification catalog. Use the certification index, sitemap, or course catalog to continue.');
        return;
      }
      const trackId = entry.id;
      const canonicalRequest = queryValue(req, 'id') === trackId && !queryValue(req, 'track');
      if (queryNames(req).has('legacy') || !canonicalRequest || hasUnknownQuery(req)) {
        sendRedirect(res, method, trackId, suffix);
        return;
      }
      let html = replaceMarkedRegion(template, SEO_START, SEO_END, certificationHead(entry, trackId));
      html = replaceMarkedRegion(html, FALLBACK_START, FALLBACK_END, certificationFallback(entry, trackId));
      if (markdownRequested) {
        if (suffix) res.setHeader('Link', `<${canonicalForTrack(trackId)}>; rel="alternate"; type="text/html"`);
        send(res, method, 200, certificationMarkdown(entry, trackId, html), 'public, max-age=0, s-maxage=86400, must-revalidate', 'text/markdown');
        return;
      }
      send(res, method, 200, html, 'public, max-age=0, s-maxage=86400, must-revalidate');
    } catch (_) {
      sendError(req, res, 500, 'content_unavailable', 'Certification page unavailable', 'The certification page could not be assembled. Continue from the certification index while this page is restored.');
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.validTrackId = validTrackId;
module.exports.resolveTrack = resolveTrack;
