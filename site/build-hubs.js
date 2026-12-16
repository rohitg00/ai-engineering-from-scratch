'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { plainMarkdown, truncateText, normalizeWhitespace, wordCount } = require('../lib/lesson-document');
const { phaseSlug, phasePath, phaseLabel, termPath, glossaryLookupKey } = require('../lib/hub-routes');
const { versionHtml } = require('./version-assets');
const { longDate } = require('./course-facts');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const REPO_ROOT = path.resolve(__dirname, '..');
const GLOSSARY_SOURCE = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/glossary/terms.md';
const MIN_TERM_WORDS = 35;
const MAX_COVERED_LESSONS = 8;
const CORE_TERMS = 20;
const MAX_LESSON_LINKS = 6;
const TERM_PAGE_DATA = path.join('glossary', 'pages.json');
const TERM_SOURCES = ['glossary/terms.md', 'glossary/pages.json'];
const FORMULA_SPAN = /=|\^|\b(?:log2?|exp|sum|max|cos|sin|sqrt)\b|\s[*\/+-]\s|^\[\[/;
const FORMULA_FUNCTIONS = /\b(?:log2?|ln|exp|sum|max|min|cos|sin|sqrt|abs)\b/g;
const COMMAND_SPAN = /^(?:[a-z][\w.-]*\s+\S|\{)/;
const FONT_LINK = 'https://fonts.googleapis.com/css2?family=VT323&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&family=JetBrains+Mono:wght@400;500;700&display=swap';
const THEME_SCRIPT = "(function(){var r=document.documentElement,s='';try{s=localStorage.getItem('theme')||'';}catch(_){}r.setAttribute('data-theme',s||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));function i(){var e=document.getElementById('themeIcon');if(e)e.textContent=r.getAttribute('data-theme')==='light'?'N':'D';}document.addEventListener('DOMContentLoaded',function(){i();var b=document.getElementById('themeToggle');if(b)b.addEventListener('click',function(){var n=r.getAttribute('data-theme')==='light'?'dark':'light';r.setAttribute('data-theme',n);try{localStorage.setItem('theme',n);}catch(_){}i();});});})();";
const GITHUB_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.4 3-.405 1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
const SITE_HEADER = `<header class="site-header"><div class="header-inner"><a href="/" class="logo"><span class="logo-icon" aria-hidden="true"></span> AI / FROM SCRATCH</a><nav class="header-nav"><a href="/#contents">Contents</a><a href="/catalog">Catalog</a><a href="/roadmap">Roadmap</a><a href="/glossary">Glossary</a><a href="/about">About</a><a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener" class="header-github">${GITHUB_ICON}<span class="star-count" data-loading="true" aria-label="GitHub stars">…</span></a></nav><button class="theme-toggle" id="themeToggle" aria-label="Toggle theme" type="button"><span class="theme-icon" id="themeIcon">N</span></button></div></header>`;
const HEAD_ASSETS = '<link rel="stylesheet" href="/style.css">\n<link rel="stylesheet" href="/hubs.css">';
const BODY_ASSETS = '<script src="/header.js" defer></script>';
const EXPLORE_LINKS = [
  ['/catalog', 'Course catalog'], ['/roadmap', 'Roadmap'], ['/learning-paths', 'Learning paths'], ['/projects', 'Projects'],
  ['/manuals', 'Manuals'], ['/cheatsheets', 'Cheat sheets'], ['/practice', 'Practice'], ['/interviews', 'Interviews'], ['/compare', 'Comparisons'], ['/how-to', 'How-to guides'],
  ['/certifications', 'Certification prep'], ['/glossary', 'Glossary'],
  ['/about', 'About'], ['/developer', 'Developer docs'], ['/sponsors', 'Sponsor us'],
];

const PHASE_HEADLINES = {
  'setup-and-tooling': 'Set Up an AI Development Environment',
  'math-foundations': 'Learn Math for Machine Learning',
  'ml-fundamentals': 'Learn Machine Learning from Scratch',
  'deep-learning-core': 'Learn Deep Learning from Scratch',
  'computer-vision': 'Learn Computer Vision from Scratch',
  'nlp-foundations-to-advanced': 'Learn NLP from Scratch',
  'speech-and-audio': 'Learn Speech and Audio AI from Scratch',
  'transformers-deep-dive': 'Learn Transformers from Scratch',
  'generative-ai': 'Learn Generative AI from Scratch',
  'reinforcement-learning': 'Learn Reinforcement Learning from Scratch',
  'llms-from-scratch': 'Build an LLM from Scratch',
  'llm-engineering': 'Learn LLM Engineering',
  'multimodal-ai': 'Learn Multimodal AI from Scratch',
  'tools-and-protocols': 'Learn Tool Calling and MCP',
  'agent-engineering': 'Build AI Agents from Scratch',
  'autonomous-systems': 'Learn Autonomous AI Systems',
  'multi-agent-and-swarms': 'Learn Multi-Agent Systems',
  'infrastructure-and-production': 'Learn LLM Serving and AI Infrastructure',
  'ethics-safety-alignment': 'Learn AI Ethics, Safety and Alignment',
  'capstone-projects': 'AI Engineering Capstone Projects',
};

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/&/g, '\\u0026').replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function count(value, singular, plural = `${singular}s`) {
  return `${value} ${value === 1 ? singular : plural}`;
}

function shortName(term) {
  return term.replace(/\s*\([^)]*\)/g, '').trim();
}

function categoryHref(category) {
  return `/glossary?category=${category.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`;
}

function listText(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function phaseLinks(phases) {
  return {
    text: listText(phases.map(phase => phase.label)),
    html: listText(phases.map(phase => `<a href="${phase.href}">${escapeHtml(phase.label)}</a>`)),
  };
}

function clipSentences(text, max) {
  const value = normalizeWhitespace(text);
  if (value.length <= max) return value;
  let out = '';
  for (const sentence of value.split(/(?<=[.!?])\s+/)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > max) break;
    out = next;
  }
  return out.length >= max * 0.6 ? out : truncateText(value, max);
}

function isPlural(name) {
  const base = shortName(name);
  if (/\s(?:&|and)\s/.test(base)) return true;
  if (/\s(?:of|for)\s/.test(base)) return false;
  return /[a-z]s$/i.test(base) && !/(?:ss|us|is|as)$/i.test(base);
}

function hoursText(minutes) {
  return minutes < 90 ? `about ${minutes} minutes` : `about ${Math.round(minutes / 60)} hours`;
}

function markdownBlocks(markdown) {
  const blocks = [];
  let lines = [];
  let fenced = false;
  const flush = () => {
    if (lines.length) blocks.push(lines.join('\n'));
    lines = [];
  };
  for (const line of String(markdown).split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      if (!fenced) flush();
      lines.push(line);
      if (fenced) flush();
      fenced = !fenced;
    } else if (fenced || line.trim()) {
      lines.push(line);
    } else {
      flush();
    }
  }
  flush();
  return blocks;
}

function standaloneText(markdown) {
  return plainMarkdown(markdown).split(/(?<=[.!?])\s+/).filter(sentence => !/\b(?:below|above)\b/i.test(sentence)).join(' ');
}

function phaseGuide(directory, root) {
  const guide = { lede: '', intro: [], prerequisites: '', start: null, command: '', record: '' };
  let markdown;
  try {
    markdown = fs.readFileSync(path.join(root, 'phases', directory, 'README.md'), 'utf8');
  } catch (_) {
    return guide;
  }
  let section = 'intro';
  for (const block of markdownBlocks(markdown)) {
    if (/^#\s/.test(block) || block.startsWith('|')) continue;
    if (/^##\s/.test(block)) {
      section = /start this phase/i.test(block) ? 'start' : 'other';
      continue;
    }
    if (block.startsWith('>')) {
      if (!guide.lede) guide.lede = plainMarkdown(block.replace(/^>\s?/gm, ''));
      continue;
    }
    if (block.startsWith('```')) {
      if (section === 'start' && !guide.command) guide.command = block.replace(/^\s*```[^\n]*\n?/, '').replace(/\n?\s*```\s*$/, '').trim();
      continue;
    }
    const label = /^\*\*([^*]+):\*\*\s*/.exec(block);
    if (section === 'intro') {
      const paragraph = standaloneText(block);
      if (!label && paragraph) guide.intro.push(paragraph);
    } else if (section === 'start' && label && /^prerequisites$/i.test(label[1])) {
      guide.prerequisites = standaloneText(block.slice(label[0].length));
    } else if (section === 'start' && label && !guide.start) {
      const link = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(block);
      if (link && !/^[a-z]+:/i.test(link[2])) {
        guide.start = { label: label[1], path: `phases/${directory}/${link[2].replace(/^\.\//, '').replace(/\/+$/, '')}` };
      }
    } else if (section === 'start' && /^Keep\b/.test(block)) {
      guide.record = plainMarkdown(block);
    }
  }
  return guide;
}

function buildPhaseModels(phases, prerequisites, lessonManifest, minutes, root) {
  const models = [];
  for (const phase of phases) {
    const label = phaseLabel(phase.id, phase.name);
    const lessons = [];
    let directory = '';
    for (const lesson of phase.lessons) {
      const match = /(phases\/([^/]+)\/([^/]+))\/?$/.exec(lesson.url || '');
      const entry = match && lessonManifest.lessons[match[1]];
      if (!entry || !entry.context || entry.context.kind !== 'course') continue;
      directory = match[2];
      lessons.push({
        path: match[1],
        url: entry.canonicalUrl,
        href: entry.canonicalUrl.slice(ORIGIN.length),
        number: (/^(\d+)-/.exec(match[3]) || [])[1] || String(lessons.length + 1).padStart(2, '0'),
        title: entry.title,
        summary: clipSentences(entry.excerpt || lesson.summary || entry.description, 200),
        headings: lesson.keywords || '',
        type: lesson.type || '',
        languages: String(lesson.lang || '').split(',').map(value => value.trim()).filter(value => value && value !== '—'),
        minutes: minutes[match[1]] || 0,
        phaseId: phase.id,
        phaseLabel: label,
      });
    }
    if (!lessons.length) continue;
    const slug = phaseSlug(directory);
    const guide = phaseGuide(directory, root);
    const start = guide.start && lessons.find(lesson => lesson.path === guide.start.path);
    guide.start = start ? { label: guide.start.label, lesson: start } : null;
    const total = lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
    models.push({
      id: phase.id,
      name: phase.name,
      label,
      number: label.split(':')[0],
      lede: guide.lede || phase.desc || '',
      slug,
      href: phasePath(slug),
      headline: `${PHASE_HEADLINES[slug] || `Learn ${phase.name}`}: ${count(lessons.length, 'Free Lesson')}`,
      lessons,
      minutes: total,
      hours: total ? Math.max(1, Math.round(total / 60)) : 0,
      guide,
      prerequisiteIds: (prerequisites && prerequisites[phase.id]) || [],
      terms: [],
    });
  }
  const byId = new Map(models.map(model => [model.id, model]));
  models.forEach((model, index) => {
    model.before = model.prerequisiteIds.map(id => byId.get(id)).filter(Boolean);
    model.after = models.filter(other => other.prerequisiteIds.includes(model.id));
    model.previous = models[index - 1] || null;
    model.next = models[index + 1] || null;
  });
  return models;
}

function isAcronym(name) {
  return /^[A-Z][A-Za-z0-9]*$/.test(name) && (name.match(/[A-Z]/g) || []).length >= 2;
}

function namePatterns(term, isOtherTerm) {
  const names = new Set();
  const inner = (/\(([^)]+)\)/.exec(term.term) || [])[1];
  for (const name of [shortName(term.term), isOtherTerm(inner) ? '' : inner, ...term.aliases]) {
    const value = String(name || '').trim();
    if (value.length > 2) names.add(value);
  }
  return [...names].map(name => {
    const source = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`(?:^|[^A-Za-z0-9-])${source}(?:e?s)?(?![A-Za-z0-9-])`, isAcronym(name) ? '' : 'i');
  });
}

function termSkipReason(term) {
  if (!term.whyItMatters && !term.example && !term.confusion) {
    return 'only a definition; no "Why it matters", "In practice" or "Common confusion" field';
  }
  const words = wordCount([term.means, term.whyItMatters, term.example, term.confusion, term.whyCalled].join(' '));
  return words < MIN_TERM_WORDS ? `${words} words of explanation; a page needs at least ${MIN_TERM_WORDS}` : '';
}

function buildTermModels(glossary, phaseModels) {
  const lessons = phaseModels.flatMap(phase => phase.lessons);
  const lessonByPath = new Map(lessons.map(lesson => [lesson.path, lesson]));
  const phaseById = new Map(phaseModels.map(phase => [phase.id, phase]));
  const models = glossary.map(term => {
    const skipReason = termSkipReason(term);
    return {
      term,
      slug: term.slug,
      page: !skipReason,
      skipReason,
      href: skipReason ? `/glossary#${term.slug}` : termPath(term.slug),
      blurb: clipSentences(plainInline(term.means), 140),
      learn: [],
      titled: [],
      mentioned: [],
      related: [],
      phases: [],
      taughtIn: [],
      coveredIn: [],
    };
  });
  const byKey = new Map();
  for (const model of models) {
    byKey.set(glossaryLookupKey(model.term.term), model);
    for (const alias of model.term.aliases) byKey.set(glossaryLookupKey(alias), model);
  }
  for (const model of models) {
    for (const link of model.term.lessons) {
      const match = /phases\/[^/?#]+\/[^/?#]+/.exec(link.url);
      const lesson = match && lessonByPath.get(match[0]);
      if (lesson && !model.learn.includes(lesson)) model.learn.push(lesson);
    }
    const patterns = namePatterns(model.term, name => byKey.has(glossaryLookupKey(name)) && byKey.get(glossaryLookupKey(name)) !== model);
    const names = field => lessons.filter(lesson => !model.learn.includes(lesson) && patterns.some(pattern => pattern.test(lesson[field])));
    model.titled = names('title');
    model.mentioned = names('headings').filter(lesson => !model.titled.includes(lesson));
    for (const name of model.term.related) {
      const related = byKey.get(glossaryLookupKey(name));
      if (!related) throw new Error(`Glossary term "${model.term.term}" has an unresolved related term "${name}"`);
      if (related !== model && !model.related.includes(related)) model.related.push(related);
    }
    const phasesOf = list => [...new Set(list.map(lesson => lesson.phaseId))].map(id => phaseById.get(id)).sort((a, b) => a.id - b.id);
    model.taughtIn = phasesOf(model.learn);
    model.coveredIn = phasesOf(model.titled.concat(model.mentioned)).filter(phase => !model.taughtIn.includes(phase));
    model.phases = model.taughtIn.concat(model.coveredIn).sort((a, b) => a.id - b.id);
    for (const phase of model.phases) phase.terms.push(model);
  }
  for (const model of models) {
    for (const other of model.related) if (!other.related.includes(model)) other.related.push(model);
  }
  for (const phase of phaseModels) phase.terms.sort((a, b) => a.term.term.localeCompare(b.term.term, 'en'));
  return models;
}

function lessonTermMap(termModels) {
  const ranked = {};
  for (const model of termModels) {
    [model.learn, model.titled, model.mentioned].forEach((lessons, rank) => {
      for (const lesson of lessons) {
        const list = ranked[lesson.path] = ranked[lesson.path] || [];
        if (!list.some(item => item.href === model.href)) list.push({ term: model.term.term, href: model.href, rank });
      }
    });
  }
  const map = {};
  for (const [lessonPath, list] of Object.entries(ranked)) {
    map[lessonPath] = list
      .sort((a, b) => a.rank - b.rank || a.term.localeCompare(b.term, 'en'))
      .slice(0, MAX_LESSON_LINKS)
      .map(({ term, href }) => ({ term, href }));
  }
  return map;
}

function fitTitle(candidates, limit = 60) {
  return candidates.find(title => title.length <= limit) || candidates[candidates.length - 1];
}

function inlineHtml(text) {
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}

function plainInline(text) {
  return String(text || '').replace(/`([^`]+)`/g, '$1');
}

function matchKey(text) {
  return String(text).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
}

function directAnswer(term) {
  const inner = (/\(([^)]+)\)/.exec(term.term) || [])[1];
  const names = [term.term, shortName(term.term), inner, ...term.aliases].filter(Boolean).map(matchKey);
  const lead = matchKey(term.means).replace(/^(?:an?|the) /, '');
  if (names.some(name => lead === name || ['', 's', 'es'].some(tail => lead.startsWith(`${name}${tail} `)))) return term.means;
  const article = /^(An?|The)\s/.exec(term.means);
  const head = term.means.split(/[,:;.]|\b(?:that|which|who|whose|where|when|while|so)\b/)[0];
  const clause = /\s(?:has|have|is|are|was|were|can|does|do|will|must)\s/.test(head);
  if (article && !clause && !isPlural(term.term)) return `${term.term} is ${article[1].toLowerCase()}${term.means.slice(article[1].length)}`;
  return `${term.term}: ${term.means}`;
}

function termTitle(term, override) {
  if (override) return override;
  const suffixes = term.example ? ['Meaning, Definition and Example', 'Definition and Example', 'Definition'] : ['Meaning and Definition', 'Definition'];
  const candidates = [term.term, shortName(term.term)].flatMap(name => suffixes.map(suffix => `${name}: ${suffix}`));
  return fitTitle(candidates.concat(truncateText(`${shortName(term.term)}: Definition`, 60)));
}

function sentences(text) {
  const out = [];
  let start = 0;
  let code = false;
  for (let index = 0; index < text.length; index++) {
    if (text[index] === '`') code = !code;
    if (code || !/[.!?]/.test(text[index]) || !/^\s+[A-Z`"(]/.test(text.slice(index + 1, index + 4))) continue;
    out.push(text.slice(start, index + 1).trim());
    start = index + 1;
  }
  return out.concat(text.slice(start).trim()).filter(Boolean);
}

function splitConfusion(text, names = []) {
  const comparisons = [];
  const rest = [];
  const named = names.filter(name => name && name.length > 1).map(name => new RegExp(`(?:^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`, 'i'));
  const standsAlone = sentence => !/^(?:It|Its|Neither|Either|Both|This|That|These|Those|They|The former|The latter)\b/.test(sentence) && named.some(pattern => pattern.test(sentence));
  let lifted = false;
  for (const sentence of sentences(text || '')) {
    const match = /^([^:.]{2,70}?\svs\s[^:]{2,70}?):\s+(\S.*)$/.exec(sentence);
    if (match) {
      comparisons.push({ label: match[1], text: /^[a-z]+(?:-[a-z]+)*[\s,]/.test(match[2]) ? match[2][0].toUpperCase() + match[2].slice(1) : match[2] });
      lifted = true;
    } else if (lifted && !standsAlone(sentence)) {
      comparisons[comparisons.length - 1].text += ` ${sentence}`;
    } else {
      rest.push(sentence);
      lifted = false;
    }
  }
  return { comparisons, rest: rest.join(' ') };
}

function isFormula(span) {
  return span.includes('=') || span.startsWith('[[') || /\p{L}/u.test(span.replace(FORMULA_FUNCTIONS, ''));
}

function codeSpans(text) {
  return (String(text || '').match(/`[^`]+`/g) || []).map(span => span.slice(1, -1))
    .filter(span => (span.length >= 6 && FORMULA_SPAN.test(span) && isFormula(span)) || (span.length >= 8 && COMMAND_SPAN.test(span)));
}

function termBlocks(term) {
  const unique = spans => spans.filter((span, index) => spans.indexOf(span) === index);
  const example = unique(codeSpans(term.example));
  return {
    lede: unique(codeSpans(term.means)).filter(span => !example.some(other => other.startsWith(span))),
    example: example.filter(span => !example.some(other => other !== span && other.startsWith(span))),
  };
}

function blockLabel(spans) {
  const commands = spans.filter(span => !FORMULA_SPAN.test(span)).length;
  if (!commands) return 'Formula';
  return commands === spans.length ? 'Code' : 'Formula and code';
}

function blockHtml(spans) {
  return spans.length ? `<p class="hub-label">${blockLabel(spans)}</p><pre class="hub-code"><code>${spans.map(escapeHtml).join('\n')}</code></pre>` : '';
}

function termView(model, context) {
  const { term } = model;
  const data = context.termData[model.slug] || {};
  const plural = isPlural(term.term);
  const answer = directAnswer(term);
  const { comparisons, rest } = splitConfusion(term.confusion, [term.term, shortName(term.term), (/\(([^)]+)\)/.exec(term.term) || [])[1], ...term.aliases]);
  const questions = [{ id: 'definition', question: `What ${plural ? 'are' : 'is'} ${term.term}?`, answer }];
  if (term.whyItMatters) questions.push({ id: 'why-it-matters', question: `Why ${plural ? 'do' : 'does'} ${term.term} matter?`, answer: term.whyItMatters });
  if (rest) questions.push({ id: 'common-confusion', question: `What is the common confusion about ${term.term}?`, answer: rest });
  const updated = [context.termDates.get(model.slug) || '', context.termData[model.slug] ? context.termDataUpdated : ''].sort().pop() || context.termUpdated;
  return { title: termTitle(term, data.title), answer, questions, faq: data.faq || [], comparisons, blocks: termBlocks(term), updated };
}

function faqJsonLd(questions) {
  return {
    '@type': 'FAQPage',
    mainEntity: questions.map(item => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: plainInline(item.answer) },
    })),
  };
}

function breadcrumbJsonLd(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: ORIGIN + item.href })),
  };
}

function breadcrumbHtml(items) {
  return `<nav class="hub-breadcrumb" aria-label="Breadcrumb"><ol>${items.map((item, index) => index === items.length - 1
    ? `<li><span aria-current="page">${escapeHtml(item.name)}</span></li>`
    : `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.name)}</a></li>`).join('')}</ol></nav>`;
}

function coreTerms(termModels) {
  const degree = model => model.related.length * 2 + model.learn.length + model.titled.length + model.mentioned.length;
  return termModels.filter(model => model.page)
    .sort((a, b) => degree(b) - degree(a) || a.term.term.localeCompare(b.term.term, 'en'))
    .slice(0, CORE_TERMS)
    .sort((a, b) => a.term.term.localeCompare(b.term.term, 'en'));
}

function siteFooter(phaseModels, termModels, categories) {
  const column = (title, links) => `<nav class="hub-footer-column" aria-label="${escapeHtml(title)}"><p class="hub-label">${escapeHtml(title)}</p>`
    + `<ul>${links.map(([href, label]) => `<li><a href="${escapeHtml(href)}">${escapeHtml(label)}</a></li>`).join('')}</ul></nav>`;
  return '<footer class="site-footer hub-footer"><div class="container"><div class="hub-footer-grid">'
    + column('Course phases', phaseModels.map(phase => [phase.href, phase.label]))
    + column('Core glossary terms', coreTerms(termModels).map(model => [model.href, model.term.term]))
    + column('Glossary by learning area', categories.map(category => [categoryHref(category), category]))
    + column('Explore', EXPLORE_LINKS)
    + '</div><div class="footer-inner"><p>AI Engineering from Scratch · open source · free forever.</p>'
    + '<div class="footer-links"><a href="https://github.com/rohitg00/ai-engineering-from-scratch" target="_blank" rel="noopener">GitHub</a></div></div></div></footer>';
}

function pagerHtml(label, previous, next) {
  const links = [
    previous && `<a href="${escapeHtml(previous.href)}" rel="prev">← ${escapeHtml(previous.text)}</a>`,
    next && `<a href="${escapeHtml(next.href)}" rel="next">${escapeHtml(next.text)} →</a>`,
  ].filter(Boolean).join('');
  return links ? `<nav class="hub-pager" aria-label="${escapeHtml(label)}">${links}</nav>` : '';
}

function lessonItemHtml(lesson, withPhase) {
  const meta = withPhase
    ? [lesson.phaseLabel]
    : [lesson.type, lesson.languages.join(', '), lesson.minutes ? `~${lesson.minutes} min` : ''].filter(Boolean);
  return `<li>${withPhase ? '' : `<span class="hub-num" aria-hidden="true">${escapeHtml(lesson.number)}</span>`}<div><a href="${lesson.href}">${escapeHtml(lesson.title)}</a>`
    + `${lesson.summary ? `<p>${escapeHtml(lesson.summary)}</p>` : ''}<p class="hub-meta">${escapeHtml(meta.join(' · '))}</p></div></li>`;
}

function termItemHtml(model) {
  return `<li><a href="${escapeHtml(model.href)}">${escapeHtml(model.term.term)}</a> <span>${escapeHtml(model.blurb)}</span></li>`;
}

function pageShell({ title, description, href, card, ogType, jsonLd, main }, context) {
  const canonical = ORIGIN + href;
  const image = `${ORIGIN}/og/${card}.png`;
  return `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<base href="/">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${image}">
<meta property="og:url" content="${canonical}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="AI Engineering from Scratch">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${image}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONT_LINK}" rel="stylesheet">
${context.headAssets}
<script>${THEME_SCRIPT}</script>
<script type="application/ld+json">${jsonForHtml({ '@context': 'https://schema.org', '@graph': jsonLd })}</script>
</head>
<body>
<a href="${href}#main" class="skip-link">Skip to content</a>
${SITE_HEADER}
${main}
${context.footer}
${context.bodyAssets}
<script defer src="https://va.vercel-scripts.com/v1/script.js"></script>
</body>
</html>
`;
}

function comparedWith(model, context) {
  const list = context.comparisons && Object.prototype.hasOwnProperty.call(context.comparisons, model.slug) ? context.comparisons[model.slug] : [];
  return (Array.isArray(list) ? list : []).filter(item => item && typeof item.title === 'string' && /^\/compare\/[a-z0-9-]+$/.test(item.href || ''));
}

function termPage(model, context) {
  const { term } = model;
  const href = termPath(model.slug);
  const canonical = ORIGIN + href;
  const crumbs = [{ name: 'Home', href: '/' }, { name: 'Glossary', href: '/glossary' }, { name: term.term, href }];
  const view = termView(model, context);
  const { questions } = view;
  const answer = id => questions.find(item => item.id === id);
  const neighbor = offset => {
    const other = context.alphabetical[context.alphabetical.indexOf(model) + offset];
    return other && { href: other.href, text: other.term.term };
  };
  const sections = [];
  const section = (id, heading, body, extra = '') => sections.push(`<section class="hub-section${extra}" aria-labelledby="${id}"><h2 id="${id}">${escapeHtml(heading)}</h2>${body}</section>`);
  if (answer('why-it-matters')) section('why-it-matters', answer('why-it-matters').question, `<p>${inlineHtml(term.whyItMatters)}</p>`);
  if (term.example) section('in-practice', `Example: ${term.term} in practice`, `<p>${inlineHtml(term.example)}</p>${blockHtml(view.blocks.example)}`);
  view.comparisons.forEach((item, index) => section(`compare-${index + 1}`, item.label, `<p>${inlineHtml(item.text)}</p>`));
  if (answer('common-confusion')) section('common-confusion', answer('common-confusion').question, `<p>${inlineHtml(answer('common-confusion').answer)}</p>`);
  if (term.whyCalled) section('name', `Why is it called ${term.term}?`, `<p>${inlineHtml(term.whyCalled)}</p>`);
  if (view.faq.length) section('faq', 'Frequently asked questions', view.faq.map(item => `<h3>${escapeHtml(item.question)}</h3><p>${inlineHtml(item.answer)}</p>`).join(''), ' hub-faq');

  const learn = [];
  if (model.learn.length) learn.push(`<p class="hub-label">Start with</p><ul class="hub-lessons">${model.learn.map(lesson => lessonItemHtml(lesson, true)).join('')}</ul>`);
  const covered = model.titled.concat(model.mentioned);
  if (covered.length) {
    learn.push(`<p class="hub-label">Lessons that name ${escapeHtml(term.term)} in a title or section</p><ul class="hub-lessons">${covered.slice(0, MAX_COVERED_LESSONS).map(lesson => lessonItemHtml(lesson, true)).join('')}</ul>`);
  }
  if (model.taughtIn.length) learn.push(`<p>Taught in ${phaseLinks(model.taughtIn).html}.</p>`);
  if (model.coveredIn.length) learn.push(`<p>${model.taughtIn.length ? 'Also covered' : 'Covered'} in ${phaseLinks(model.coveredIn).html}.</p>`);
  if (!model.phases.length) {
    learn.push(`<p>No lesson links to this term yet. Search the <a href="/catalog?q=${encodeURIComponent(shortName(term.term))}">course catalog</a> for it.</p>`);
  }
  section('learn', `Learn ${term.term} in the course`, learn.join(''));
  if (model.related.length) section('related', 'Related terms', `<ul class="hub-terms">${model.related.map(termItemHtml).join('')}</ul>`);
  const compared = comparedWith(model, context);
  if (compared.length) section('compared-with', 'Compared with', `<ul class="hub-columns">${compared.map(item => `<li><a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a></li>`).join('')}</ul>`);
  if (term.sources.length) {
    section('sources', 'Sources', `<ul class="hub-sources">${term.sources.map(source => `<li><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener">${escapeHtml(source.label)}</a></li>`).join('')}</ul>`);
  }
  const peers = context.termModels.filter(other => other !== model && other.term.category === term.category);
  if (peers.length) {
    section('category', `More terms in ${term.category}`, `<ul class="hub-columns">${peers.map(peer => `<li><a href="${escapeHtml(peer.href)}">${escapeHtml(peer.term.term)}</a></li>`).join('')}</ul><p><a href="${categoryHref(term.category)}">Open the ${escapeHtml(term.category)} list in the glossary</a></p>`);
  }

  const main = `<main id="main" class="hub-page"><div class="container hub-wrap">${breadcrumbHtml(crumbs)}`
    + `<header class="hub-hero"><p class="hub-kicker"><a href="${categoryHref(term.category)}">${escapeHtml(term.category)}</a> · Glossary term</p>`
    + `<h1>${escapeHtml(questions[0].question)}</h1><p class="hub-lede">${inlineHtml(view.answer)}</p>${blockHtml(view.blocks.lede)}`
    + `${term.aliases.length ? `<p class="hub-aliases">Also called ${escapeHtml(listText(term.aliases))}.</p>` : ''}`
    + `${view.updated ? `<p class="hub-updated">Last updated <time datetime="${view.updated}">${longDate(view.updated)}</time></p>` : ''}`
    + `${term.says ? `<figure class="hub-says"><figcaption>What people say</figcaption><blockquote><p>“${escapeHtml(term.says)}”</p></blockquote></figure>` : ''}</header>`
    + sections.join('')
    + pagerHtml('Previous and next glossary term', neighbor(-1), neighbor(1))
    + `<p class="hub-source">This entry comes from <a href="${GLOSSARY_SOURCE}" target="_blank" rel="noopener">glossary/terms.md</a> on GitHub. <a href="/glossary">Browse all ${context.termModels.length} glossary terms</a>.</p>`
    + '</div></main>';

  return pageShell({
    title: view.title,
    description: clipSentences(plainInline(view.answer), 160),
    href,
    card: `term/${model.slug}`,
    ogType: 'article',
    jsonLd: [
      {
        '@type': 'DefinedTerm',
        '@id': `${canonical}#term`,
        name: term.term,
        ...(term.aliases.length ? { alternateName: term.aliases } : {}),
        description: plainInline(view.answer),
        url: canonical,
        inDefinedTermSet: { '@type': 'DefinedTermSet', '@id': `${ORIGIN}/glossary#terms`, name: 'AI Engineering Glossary', url: `${ORIGIN}/glossary` },
      },
      breadcrumbJsonLd(crumbs),
      faqJsonLd(view.faq.length ? view.faq : questions),
    ].concat(view.updated ? [{ '@type': 'WebPage', '@id': canonical, url: canonical, name: view.title, dateModified: view.updated, mainEntity: { '@id': `${canonical}#term` } }] : []),
    main,
  }, context);
}

function phaseFacts(phase) {
  const types = new Map();
  const languages = new Map();
  for (const lesson of phase.lessons) {
    if (lesson.type) types.set(lesson.type, (types.get(lesson.type) || 0) + 1);
    for (const language of lesson.languages) languages.set(language, (languages.get(language) || 0) + 1);
  }
  return {
    types: [...types].sort((a, b) => b[1] - a[1]),
    languages: [...languages].sort((a, b) => b[1] - a[1]).map(([language]) => language),
  };
}

function phaseQuestions(phase, facts) {
  const total = phase.lessons.length;
  let typeText = '';
  if (facts.types.length === 1) typeText = `, all ${facts.types[0][0]} lessons`;
  else if (facts.types.length > 1) typeText = `: ${listText(facts.types.map(([type, value]) => count(value, `${type} lesson`)))}`;
  const languageText = facts.languages.length ? ` The lesson code uses ${listText(facts.languages.slice(0, 4))}.` : '';
  const plain = text => ({ answer: text, html: escapeHtml(text) });
  const questions = [{ question: `How many lessons are in ${phase.label}?`, ...plain(`${phase.number} has ${count(total, 'lesson')}${typeText}.${languageText}`) }];
  const guide = phase.guide.prerequisites ? `The phase guide gives these prerequisites: ${phase.guide.prerequisites}` : '';
  let prerequisites = plain(guide || 'No earlier phase is required. Start with the first lesson.');
  if (phase.before.length) {
    const lead = guide ? `${guide} ` : '';
    const before = phaseLinks(phase.before);
    prerequisites = {
      answer: `${lead}In the course roadmap, this phase builds on ${before.text}.`,
      html: `${escapeHtml(lead)}In the course roadmap, this phase builds on ${before.html}.`,
    };
  }
  questions.push({ question: `What should I know before I start ${phase.number}?`, ...prerequisites });
  questions.push({ question: `Is ${phase.number} free?`, ...plain(`Yes. All ${count(total, 'lesson')} are free to read on this site, and you do not need an account. The lesson code is open source under the MIT license.`) });
  if (phase.minutes) {
    questions.push({ question: `How long does ${phase.number} take?`, ...plain(`The time estimates of all ${count(total, 'lesson')} add up to ${hoursText(phase.minutes)}.`) });
  }
  if (phase.after.length) {
    const after = phaseLinks(phase.after);
    const verb = phase.after.length === 1 ? 'builds' : 'build';
    questions.push({ question: `What comes after ${phase.number}?`, answer: `${after.text} ${verb} on this phase.`, html: `${after.html} ${verb} on this phase.` });
  }
  return questions;
}

function phaseDescription(phase) {
  const lessons = count(phase.lessons.length, 'free lesson');
  const first = phase.lessons[0].title;
  const last = phase.lessons[phase.lessons.length - 1].title;
  const candidates = [`${phase.lede} ${lessons}, from ${first} to ${last}.`, `${phase.lede} ${lessons}, starting with ${first}.`, `${phase.lede} ${lessons}.`];
  return candidates.find(candidate => candidate.length <= 160) || clipSentences(phase.lede, 160);
}

function phasePage(phase, context) {
  const canonical = ORIGIN + phase.href;
  const crumbs = [{ name: 'Home', href: '/' }, { name: 'Course catalog', href: '/catalog' }, { name: phase.label, href: phase.href }];
  const facts = phaseFacts(phase);
  const questions = phaseQuestions(phase, facts);
  const description = phaseDescription(phase);
  const stats = [`<li><strong>${phase.lessons.length}</strong> lessons</li>`]
    .concat(facts.types.length > 1 ? facts.types.map(([type, total]) => `<li><strong>${total}</strong> ${escapeHtml(type.toLowerCase())}</li>`) : [])
    .concat(phase.hours ? [`<li><strong>~${phase.hours}</strong> hours</li>`] : [])
    .concat(facts.languages.length ? [`<li>${escapeHtml(facts.languages.slice(0, 4).join(', '))}</li>`] : []);
  const { start, command, record, intro } = phase.guide;
  const startHtml = start
    ? `<section class="hub-section" aria-labelledby="start"><h2 id="start">Start ${phase.number}</h2><p><span class="hub-label">${escapeHtml(start.label)}</span> <a href="${start.lesson.href}">${escapeHtml(start.lesson.title)}</a></p>`
      + `${command ? `<p>Run this command from the repository root:</p><pre class="hub-code"><code>${escapeHtml(command)}</code></pre>` : ''}`
      + `${record ? `<p>${escapeHtml(record)}</p>` : ''}</section>`
    : '';
  const termsHtml = phase.terms.length
    ? `<section class="hub-section" aria-labelledby="terms"><h2 id="terms">Glossary terms in this phase</h2><ul class="hub-terms">${phase.terms.map(termItemHtml).join('')}</ul></section>`
    : '';
  const neighbor = other => other && { href: other.href, text: other.label };

  const main = `<main id="main" class="hub-page"><div class="container hub-wrap">${breadcrumbHtml(crumbs)}`
    + `<header class="hub-hero"><p class="hub-kicker">${escapeHtml(phase.number)} · ${escapeHtml(phase.name)}</p><h1>${escapeHtml(phase.headline)}</h1>`
    + `<p class="hub-lede">${escapeHtml(phase.lede)}</p><ul class="hub-stats">${stats.join('')}</ul>`
    + (start ? `<nav class="hub-start" aria-label="Phase lessons"><a href="${start.lesson.href}">Start with ${escapeHtml(start.lesson.title)} →</a><a href="${phase.href}#lessons">All lessons</a></nav>` : '')
    + (phase.sheets.length ? `<details class="hub-sheet"><summary>Cheat sheets (${phase.sheets.length})</summary><ul>${phase.sheets.map(sheet => `<li><a href="${escapeHtml(sheet.href)}">${escapeHtml(sheet.title)}</a></li>`).join('')}</ul></details>` : '')
    + `${intro.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}</header>`
    + startHtml
    + `<section class="hub-section" aria-labelledby="lessons"><h2 id="lessons">All ${count(phase.lessons.length, 'lesson')} in ${escapeHtml(phase.number)}</h2><ol class="hub-lessons">${phase.lessons.map(lesson => lessonItemHtml(lesson, false)).join('')}</ol></section>`
    + termsHtml
    + `<section class="hub-section hub-faq" aria-labelledby="faq"><h2 id="faq">Frequently asked questions</h2>${questions.map(item => `<h3>${escapeHtml(item.question)}</h3><p>${item.html}</p>`).join('')}</section>`
    + pagerHtml('Previous and next phase', neighbor(phase.previous), neighbor(phase.next))
    + '</div></main>';

  return pageShell({
    title: phase.headline,
    description,
    href: phase.href,
    card: `phase/${phase.slug}`,
    ogType: 'website',
    jsonLd: [
      {
        '@type': 'Course',
        '@id': `${canonical}#course`,
        name: phase.label,
        description,
        url: canonical,
        inLanguage: 'en',
        isAccessibleForFree: true,
        ...(phase.hours ? { timeRequired: `PT${phase.hours}H` } : {}),
        ...(phase.before.length ? { coursePrerequisites: phase.before.map(other => ({ '@type': 'Course', name: other.label, url: ORIGIN + other.href })) } : {}),
        isPartOf: { '@type': 'Course', name: 'AI Engineering from Scratch', url: ORIGIN },
        hasPart: phase.lessons.map(lesson => ({ '@type': 'LearningResource', name: lesson.title, url: lesson.url })),
      },
      breadcrumbJsonLd(crumbs),
      faqJsonLd(questions),
    ],
    main,
  }, context);
}

function termMarkdown(model, context) {
  const { term } = model;
  const view = termView(model, context);
  const fence = spans => (spans.length ? ['', `${blockLabel(spans)}:`, '', '```text', ...spans, '```'] : []);
  const lines = [`# ${view.questions[0].question}`, '', `Canonical page: ${ORIGIN}${termPath(model.slug)}`, `Category: ${term.category}`];
  if (term.aliases.length) lines.push(`Also called: ${term.aliases.join(', ')}`);
  if (view.updated) lines.push(`Last updated: ${view.updated}`);
  lines.push('', view.answer, ...fence(view.blocks.lede));
  if (term.says) lines.push('', `What people say: "${term.says}"`);
  for (const item of view.questions.filter(question => question.id === 'why-it-matters')) lines.push('', `## ${item.question}`, '', item.answer);
  if (term.example) lines.push('', `## Example: ${term.term} in practice`, '', term.example, ...fence(view.blocks.example));
  for (const item of view.comparisons) lines.push('', `## ${item.label}`, '', item.text);
  for (const item of view.questions.filter(question => question.id === 'common-confusion')) lines.push('', `## ${item.question}`, '', item.answer);
  if (term.whyCalled) lines.push('', `## Why is it called ${term.term}?`, '', term.whyCalled);
  if (view.faq.length) {
    lines.push('', '## Frequently asked questions');
    for (const item of view.faq) lines.push('', `### ${item.question}`, '', item.answer);
  }
  const lessonLine = lesson => `- [${lesson.title}](${lesson.url})${lesson.summary ? `: ${lesson.summary}` : ''} (${lesson.phaseLabel})`;
  const phaseList = phases => listText(phases.map(phase => `[${phase.label}](${ORIGIN}${phase.href})`));
  lines.push('', `## Learn ${term.term} in the course`);
  if (model.learn.length) lines.push('', 'Start with:', '', ...model.learn.map(lessonLine));
  const covered = model.titled.concat(model.mentioned).slice(0, MAX_COVERED_LESSONS);
  if (covered.length) lines.push('', `Lessons that name ${term.term} in a title or section:`, '', ...covered.map(lessonLine));
  if (model.taughtIn.length) lines.push('', `Taught in ${phaseList(model.taughtIn)}.`);
  if (model.coveredIn.length) lines.push('', `${model.taughtIn.length ? 'Also covered' : 'Covered'} in ${phaseList(model.coveredIn)}.`);
  if (!model.phases.length) lines.push('', `No lesson links to this term yet. Search the [course catalog](${ORIGIN}/catalog?q=${encodeURIComponent(shortName(term.term))}) for it.`);
  if (model.related.length) {
    lines.push('', '## Related terms', '');
    for (const related of model.related) lines.push(`- [${related.term.term}](${ORIGIN}${related.href})\n  ${related.blurb}`);
  }
  const compared = comparedWith(model, context);
  if (compared.length) {
    lines.push('', '## Compared with', '');
    for (const item of compared) lines.push(`- [${item.title}](${ORIGIN}${item.href})`);
  }
  if (term.sources.length) {
    lines.push('', '## Sources', '');
    for (const source of term.sources) lines.push(`- [${source.label}](${source.url})`);
  }
  const peers = context.termModels.filter(other => other !== model && other.term.category === term.category);
  if (peers.length) {
    lines.push('', `## More terms in ${term.category}`, '', ...peers.map(peer => `- [${peer.term.term}](${ORIGIN}${peer.href})`), '', `[Open the ${term.category} list in the glossary](${ORIGIN}${categoryHref(term.category)})`);
  }
  lines.push('', `This entry comes from [glossary/terms.md](${GLOSSARY_SOURCE}) on GitHub. [Browse all ${context.termModels.length} glossary terms](${ORIGIN}/glossary).`);
  lines.push('', `[Glossary](${ORIGIN}/glossary) | [Curriculum index](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function phaseMarkdown(phase) {
  const lines = [`# ${phase.headline}`, '', `Canonical page: ${ORIGIN}${phase.href}`, '', phase.lede];
  for (const paragraph of phase.guide.intro) lines.push('', paragraph);
  const { start, command, record } = phase.guide;
  if (start) {
    lines.push('', `## Start ${phase.number}`, '', `${start.label} [${start.lesson.title}](${start.lesson.url})`);
    if (command) lines.push('', 'Run this command from the repository root:', '', '```bash', command, '```');
    if (record) lines.push('', record);
  }
  lines.push('', `## All ${count(phase.lessons.length, 'lesson')} in ${phase.number}`, '');
  for (const lesson of phase.lessons) {
    const meta = [lesson.type, lesson.languages.join(', '), lesson.minutes ? `~${lesson.minutes} min` : ''].filter(Boolean).join(' · ');
    lines.push(`${lesson.number}. [${lesson.title}](${lesson.url})${lesson.summary ? `: ${lesson.summary}` : ''}${meta ? ` (${meta})` : ''}`);
  }
  if (phase.terms.length) {
    lines.push('', '## Glossary terms in this phase', '');
    for (const model of phase.terms) lines.push(`- [${model.term.term}](${ORIGIN}${model.href})\n  ${model.blurb}`);
  }
  lines.push('', '## Frequently asked questions');
  for (const item of phaseQuestions(phase, phaseFacts(phase))) lines.push('', `### ${item.question}`, '', item.answer);
  lines.push('', `[Course catalog](${ORIGIN}/catalog) | [Curriculum index](${ORIGIN}/llms.txt)`, '');
  return lines.join('\n');
}

function glossaryJsonLd(termModels) {
  return {
    '@context': 'https://schema.org',
    '@type': 'DefinedTermSet',
    '@id': `${ORIGIN}/glossary#terms`,
    name: 'AI Engineering Glossary',
    url: `${ORIGIN}/glossary`,
    inLanguage: 'en',
    hasDefinedTerm: termModels.map(model => ({ '@type': 'DefinedTerm', name: model.term.term, url: ORIGIN + model.href })),
  };
}

function glossaryIndexHtml(termModels, categories) {
  const groups = categories.map(category => {
    const members = termModels.filter(model => model.term.category === category)
      .sort((a, b) => a.term.term.localeCompare(b.term.term, 'en'));
    if (!members.length) return '';
    const links = members.map(model => (model.page
      ? `<li><a href="glossary/${model.slug}" data-term-page="${model.slug}">${escapeHtml(model.term.term)}</a></li>`
      : `<li><a href="#${model.slug}">${escapeHtml(model.term.term)}</a></li>`)).join('');
    return `            <section aria-label="${escapeHtml(category)}"><h3>${escapeHtml(category)}</h3><ul>${links}</ul></section>`;
  }).filter(Boolean);
  const pages = termModels.filter(model => model.page).length;
  return `          <section class="glossary-index" aria-labelledby="glossaryIndexTitle" data-generated-discovery="glossary">\n`
    + `            <h2 id="glossaryIndexTitle">All ${termModels.length} terms by learning area</h2>\n`
    + `            <p>${pages} terms have their own page with the definition, why it matters, common confusion and course links.</p>\n`
    + `            <div class="glossary-index-groups">\n${groups.join('\n')}\n            </div>\n`
    + '          </section>';
}

function writeFiles(directory, files, extension) {
  fs.mkdirSync(directory, { recursive: true });
  const keep = new Set(files.map(file => file.name + extension));
  for (const name of fs.readdirSync(directory)) {
    if (name.endsWith(extension) && !keep.has(name)) fs.unlinkSync(path.join(directory, name));
  }
  for (const file of files) fs.writeFileSync(path.join(directory, file.name + extension), file.body, 'utf8');
}

function readTermData(root) {
  const file = path.join(root, TERM_PAGE_DATA);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
}

function buildHubs({ phases, prerequisites, glossary, categories, lessonManifest, minutes = {}, root = REPO_ROOT, siteDir = __dirname, cheatsheets = {}, termData = readTermData(root), comparisons = {}, dates = () => '', termDates = new Map() }) {
  const phaseModels = buildPhaseModels(phases, prerequisites, lessonManifest, minutes, root);
  for (const phase of phaseModels) phase.sheets = cheatsheets[phase.slug] || [];
  const termModels = buildTermModels(glossary, phaseModels);
  const context = {
    phaseModels,
    termModels,
    alphabetical: termModels.slice().sort((a, b) => a.term.term.localeCompare(b.term.term, 'en')),
    termData,
    comparisons,
    termUpdated: dates(TERM_SOURCES),
    termDates,
    termDataUpdated: dates(TERM_SOURCES[1]),
    footer: siteFooter(phaseModels, termModels, categories),
    headAssets: versionHtml(HEAD_ASSETS, siteDir),
    bodyAssets: versionHtml(BODY_ASSETS, siteDir),
  };
  const pages = termModels.filter(model => model.page);
  const unknown = Object.keys(termData).filter(slug => !pages.some(model => model.slug === slug));
  if (unknown.length) throw new Error(`${TERM_PAGE_DATA} names glossary slugs that have no term page: ${unknown.join(', ')}`);
  const titles = new Map();
  for (const model of pages) {
    const title = termView(model, context).title;
    if (title.length > 60) throw new Error(`Glossary title for "${model.slug}" is over 60 characters: ${title}`);
    if (titles.has(title)) throw new Error(`Glossary terms "${titles.get(title)}" and "${model.slug}" share the title "${title}"`);
    titles.set(title, model.slug);
  }
  return {
    phaseModels,
    termModels,
    termPages: pages.map(model => ({ name: model.slug, href: model.href, updated: termView(model, context).updated, html: termPage(model, context), markdown: termMarkdown(model, context) })),
    phasePages: phaseModels.map(phase => ({ name: phase.slug, href: phase.href, html: phasePage(phase, context), markdown: phaseMarkdown(phase) })),
    lessonTerms: lessonTermMap(termModels),
    glossaryJsonLd: `  <script type="application/ld+json">${jsonForHtml(glossaryJsonLd(termModels))}</script>`,
    glossaryIndex: glossaryIndexHtml(termModels, categories),
    skipped: termModels.filter(model => !model.page).map(model => ({ term: model.term.term, reason: model.skipReason })),
  };
}

function writeHubs(options, siteDir = __dirname) {
  const hubs = buildHubs({ ...options, siteDir });
  for (const [kind, list] of [['glossary', hubs.termPages], ['phase', hubs.phasePages]]) {
    writeFiles(path.join(siteDir, 'hubs', kind), list.map(page => ({ name: page.name, body: page.html })), '.html');
    writeFiles(path.join(siteDir, 'agent-pages', kind), list.map(page => ({ name: page.name, body: page.markdown })), '.md');
  }
  fs.writeFileSync(path.join(siteDir, 'lesson-terms.json'), JSON.stringify({ lessons: hubs.lessonTerms }) + '\n', 'utf8');
  console.log(`   wrote ${hubs.termPages.length} glossary term pages (${hubs.skipped.length} short entries stay on /glossary) and ${hubs.phasePages.length} phase hubs`);
  return hubs;
}

module.exports = { buildHubs, writeHubs, SITE_HEADER, breadcrumbJsonLd, fitTitle, lessonTermMap, directAnswer, splitConfusion, termBlocks, longDate, MAX_LESSON_LINKS };
