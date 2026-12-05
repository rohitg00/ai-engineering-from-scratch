#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { lessonCleanPath } = require('../lib/hub-routes');
const { documentMarkdown } = require('../lib/html-markdown');
const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://aiengineeringfromscratch.com';
const SITE_NAME = 'AI Engineering from Scratch';
const PAGE_DIR = 'hubs/project';
const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;
const LANGUAGE_NAMES = { python: 'Python', typescript: 'TypeScript', rust: 'Rust', go: 'Go' };
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LANGUAGES = new Set(['python', 'typescript', 'rust', 'go']);
const LEVELS = [
  { level: 1, name: 'Starter', summary: 'One program, one clear input and output. No model needed to pass the tests.' },
  { level: 2, name: 'Builder', summary: 'A pipeline of three or more parts with a typed contract between them.' },
  { level: 3, name: 'Engineer', summary: 'State, budgets, retries, traces, and one measured eval number.' },
  { level: 4, name: 'Systems', summary: 'Isolation, concurrency, protocols, many tools, long-running work.' },
  { level: 5, name: 'Frontier', summary: 'Compare agent systems, trace failures, and measure reproducible experiments.' },
];

function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function relative(root, file) { return path.relative(root, file).split(path.sep).join('/'); }
function ensure(condition, message) { if (!condition) throw new Error(message); }
function within(root, file) {
  const base = fs.realpathSync(root);
  const resolved = path.resolve(file);
  let ancestor = resolved;
  const missing = [];
  while (!fs.existsSync(ancestor)) {
    missing.unshift(path.basename(ancestor));
    ancestor = path.dirname(ancestor);
  }
  const check = path.join(fs.realpathSync(ancestor), ...missing);
  const rel = path.relative(base, check);
  ensure(!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel), `path escapes project root: ${file}`);
  return resolved;
}
function localPath(root, value, label, exists = true) {
  ensure(typeof value === 'string' && value && !path.isAbsolute(value) && !value.includes('\\'), `${label}: expected relative path`);
  const file = within(root, path.join(root, value));
  ensure(!exists || fs.existsSync(file), `${label}: missing ${value}`);
  return file;
}
function filesUnder(root) {
  if (!fs.existsSync(root)) return [];
  const files = [];
  function visit(dir) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = within(root, path.join(dir, item.name));
      if (item.isDirectory()) visit(file);
      else if (fs.statSync(file).isFile()) files.push(file);
    }
  }
  visit(root);
  return files;
}
function nonemptyDirectory(root, file, label) {
  within(root, file);
  ensure(fs.existsSync(file) && fs.statSync(file).isDirectory() && filesUnder(file).length, `${label}: nonempty directory required`);
}
function requireText(value, label) { ensure(typeof value === 'string' && value.trim(), `${label}: nonempty text required`); }
function argv(value, label) { ensure(Array.isArray(value) && value.length && value.every(x => typeof x === 'string' && x.length), `${label}: nonempty argv array required`); }
function figureRegistry(root) {
  const registry = new Map();
  const site = path.join(root, 'site');
  const sources = [path.join(site, 'figures-projects.js'), ...filesUnder(path.join(site, 'figures', 'projects')).filter(file => file.endsWith('.js'))];
  for (const file of sources.filter(fs.existsSync)) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(/['"](pj-[a-z0-9-]+)['"]\s*:/g)) registry.set(match[1], relative(site, file));
    for (const match of text.matchAll(/\.register\s*\(\s*['"](pj-[a-z0-9-]+)['"]/g)) registry.set(match[1], relative(site, file));
  }
  return registry;
}
function validateRunners(stage, project, label) {
  const language = stage.language || String(project.languages[0]).toLowerCase();
  ensure(typeof language === 'string' && language.split('+').every(part => LANGUAGES.has(part)), `${label}: unsupported language`);
  const runners = stage.runners || [{ language, ...(stage.runner ? { argv: stage.runner } : {}) }];
  ensure(Array.isArray(runners) && runners.length, `${label}: runners required`);
  for (const runner of runners) {
    ensure(runner && typeof runner === 'object' && LANGUAGES.has(runner.language || language), `${label}: each runner needs one language`);
    if (runner.argv !== undefined) argv(runner.argv, `${label}.argv`);
    for (const timeout of [stage.timeout, runner.timeout].filter(value => value !== undefined)) ensure(Number.isFinite(timeout) && timeout > 0 && timeout <= 600, `${label}: invalid timeout`);
    for (const requirements of [stage.requires, runner.requires].filter(value => value !== undefined)) ensure(Array.isArray(requirements) && requirements.every(value => typeof value === 'string' && value), `${label}: requires must list executable names`);
    if (runner.optional !== undefined) ensure(typeof runner.optional === 'boolean', `${label}: optional must be boolean`);
    for (const argument of runner.argv || []) for (const token of argument.matchAll(/\{([^}]+)\}/g)) ensure(['workspace', 'project', 'stage', 'tests', 'python'].includes(token[1]), `${label}: unknown runner placeholder ${token[0]}`);
  }
  return language;
}

function loadProject(dir, options = {}) {
  const root = options.root || ROOT;
  const strict = !!options.strict;
  const registry = options.registry || figureRegistry(root);
  const manifest = path.join(dir, 'project.json');
  if (!fs.existsSync(manifest)) return null;
  within(path.join(root, 'projects'), dir);
  within(dir, manifest);
  const raw = fs.readFileSync(manifest);
  const project = JSON.parse(raw.toString('utf8'));
  const id = path.basename(dir);
  const label = relative(root, manifest);
  ensure(project.id === id && SLUG.test(id), `${label}: id must match lowercase hyphenated directory`);
  for (const key of ['title', 'tagline', 'summary']) requireText(project[key], `${label}.${key}`);
  ensure(LEVELS.some(level => level.level === project.level), `${label}: level must be 1-5`);
  ensure(Number.isFinite(project.hours) && project.hours > 0, `${label}: hours must be positive`);
  ensure(Array.isArray(project.languages) && project.languages.length && project.languages.every(language => LANGUAGES.has(String(language).toLowerCase())), `${label}: supported languages required`);
  ensure(['ready', 'draft'].includes(project.status), `${label}: status must be ready or draft`);
  ensure(['core', 'community'].includes(project.source), `${label}: source must be core or community`);
  ensure(Array.isArray(project.stages) && project.stages.length, `${label}: stages must be nonempty`);
  const ready = project.status === 'ready';
  if (ready) {
    ensure(fs.existsSync(within(dir, path.join(dir, 'README.md'))), `${label}: README.md required`);
    nonemptyDirectory(dir, path.join(dir, 'solution'), `${label}.solution`);
    if (strict) ensure(project.stages.length >= 4 && project.stages.length <= 8, `${label}: ready projects need 4-8 stages`);
  }
  const seen = new Set();
  const scripts = new Set();
  const stages = project.stages.map((stage, index) => {
    ensure(stage && SLUG.test(stage.id || '') && !seen.has(stage.id), `${label}: invalid or duplicate stage id ${stage && stage.id}`);
    seen.add(stage.id);
    for (const key of ['title', 'summary']) requireText(stage[key], `${label}.${stage.id}.${key}`);
    ensure(Number.isFinite(stage.hours) && stage.hours > 0, `${label}.${stage.id}: hours must be positive`);
    const language = validateRunners(stage, project, `${label}.${stage.id}`);
    const stageDir = within(dir, path.join(dir, 'stages', stage.id));
    const doc = within(dir, path.join(stageDir, 'docs', 'en.md'));
    if (ready) {
      ensure(fs.existsSync(doc) && fs.statSync(doc).isFile(), `${relative(root, doc)} is missing`);
      nonemptyDirectory(dir, path.join(stageDir, 'starter'), `${label}.${stage.id}.starter`);
      nonemptyDirectory(dir, path.join(stageDir, 'tests'), `${label}.${stage.id}.tests`);
    }
    const text = fs.existsSync(doc) ? fs.readFileSync(doc, 'utf8') : '';
    const figures = [...new Set([...(stage.figure ? [stage.figure] : []), ...Array.from(text.matchAll(/```figure\s*\n([^`]+)```/g), match => match[1].trim())])];
    if (ready && strict) ensure(figures.length, `${label}.${stage.id}: at least one mechanism figure is required`);
    for (const figure of figures) {
      ensure(registry.has(figure), `${label}.${stage.id}: unregistered figure ${figure}`);
      scripts.add(registry.get(figure));
    }
    return { ...stage, language, number: index + 1, doc: relative(root, doc), contentUrl: `project-content/${id}/stages/${stage.id}/docs/en.md`, tests: relative(root, path.join(stageDir, 'tests')), figures };
  });
  if (project.demo !== undefined) {
    ensure(project.demo && typeof project.demo === 'object', `${label}.demo must be an object`);
    if (project.demo.command !== undefined) argv(project.demo.command, `${label}.demo.command`);
    if (project.demo.cwd !== undefined) localPath(dir, project.demo.cwd, `${label}.demo.cwd`);
    for (const key of ['path', 'poster', 'video']) if (project.demo[key] !== undefined) localPath(dir, project.demo[key], `${label}.demo.${key}`, strict);
  }
  if (project.demos !== undefined) {
    ensure(Array.isArray(project.demos), `${label}.demos must be an array`);
    for (const demo of project.demos) {
      ensure(demo && typeof demo === 'object', `${label}.demos item must be an object`);
      for (const key of ['gif', 'poster', 'video']) if (demo[key] !== undefined) localPath(dir, demo[key], `${label}.demos.${key}`, strict);
    }
  }
  if (ready && strict) {
    ensure(project.demo && project.demo.command, `${label}: a runnable demo command is required`);
    ensure(project.demos && project.demos.some(demo => demo.gif || demo.video), `${label}: a recorded demo is required`);
  }
  const figureScripts = [...scripts];
  const figureVersions = {};
  for (const script of figureScripts) figureVersions[script] = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'site', script))).digest('hex').slice(0, 16);
  const loaded = { ...project, path: relative(root, dir), readme: relative(root, path.join(dir, 'README.md')), contentBase: `project-content/${id}`, manifestHash: crypto.createHash('sha256').update(raw).digest('hex'), stages, figureScripts, figureVersions };
  loaded.lessons = projectLessons(loaded, root);
  return loaded;
}

function buildData(options = {}) {
  const root = options.root || ROOT;
  const projectsDir = path.join(root, 'projects');
  const registry = figureRegistry(root);
  const loaded = fs.existsSync(projectsDir) ? fs.readdirSync(projectsDir, { withFileTypes: true }).filter(entry => entry.isDirectory() && !entry.name.startsWith('_') && !entry.name.startsWith('.')).map(entry => loadProject(path.join(projectsDir, entry.name), { ...options, root, registry })).filter(Boolean) : [];
  const projects = loaded.filter(project => project.status === 'ready').sort((a, b) => a.level - b.level || a.title.localeCompare(b.title));
  const readyIds = new Set(projects.map(project => project.id));
  const roadmapFile = path.join(projectsDir, 'roadmap.json');
  const roadmap = fs.existsSync(roadmapFile) ? readJson(roadmapFile).planned : [];
  ensure(Array.isArray(roadmap), 'roadmap.planned must be an array');
  const seen = new Set();
  for (const entry of roadmap) {
    ensure(entry && SLUG.test(entry.id || '') && !seen.has(entry.id), `roadmap: invalid or duplicate id ${entry && entry.id}`);
    ensure(LEVELS.some(level => level.level === entry.level), `roadmap: invalid level for ${entry.id}`);
    requireText(entry.title, `roadmap.${entry.id}.title`);
    seen.add(entry.id);
  }
  const planned = roadmap.filter(project => !readyIds.has(project.id)).map(project => ({ ...project, status: 'planned' }));
  for (const project of loaded.filter(project => project.status === 'draft')) if (!seen.has(project.id)) planned.push({ ...project, status: 'draft' });
  const pathsDir = path.join(root, 'learning-paths');
  const routes = fs.existsSync(pathsDir) ? fs.readdirSync(pathsDir).filter(file => file.endsWith('.json')).sort().map(file => readJson(path.join(pathsDir, file))) : [];
  const roles = routes.filter(route => route.kind === 'career-route' && Array.isArray(route.projects)).map(route => {
    for (const id of route.projects) ensure(readyIds.has(id), `learning-paths/${route.id}: ${id} is not a ready project`);
    return { id: route.id, title: route.title, projects: route.projects.slice() };
  });
  return { generated: new Date().toISOString().slice(0, 10), repo: 'https://github.com/rohitg00/ai-engineering-from-scratch', levels: LEVELS, projects, planned, roles };
}

function bundleContent(data, root, outDir) {
  const content = path.join(outDir, 'project-content');
  fs.mkdirSync(content, { recursive: true });
  for (const project of data.projects) {
    const source = path.join(root, project.path);
    const copy = file => {
      const target = path.join(content, project.id, relative(source, file));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(within(source, file), target);
    };
    copy(path.join(source, 'README.md'));
    for (const stage of project.stages) for (const file of filesUnder(path.join(source, 'stages', stage.id, 'docs'))) copy(file);
    for (const file of filesUnder(path.join(source, 'media'))) copy(file);
    for (const demo of [project.demo, ...(project.demos || [])].filter(Boolean)) for (const key of ['path', 'poster', 'video', 'gif']) if (demo[key] && fs.existsSync(path.join(source, demo[key]))) copy(path.join(source, demo[key]));
  }
}

function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function jsonForHtml(value) {
  return JSON.stringify(value).replace(/&/g, '\\u0026').replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}
function countLabel(value, singular, plural) { return `${Number(value).toLocaleString('en')} ${Number(value) === 1 ? singular : plural}`; }
function listText(items) { return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`; }
function fitTitle(candidates, limit = TITLE_LIMIT) { return candidates.find(title => title.length <= limit) || candidates[candidates.length - 1]; }
function clip(text, limit = DESCRIPTION_LIMIT) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (value.length <= limit) return value;
  const cut = value.slice(0, limit - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(limit / 2))).replace(/[\s,;:.]+$/, '')}…`;
}
function projectPath(id) { return `/projects/${id}`; }
function projectTitle(project) {
  return fitTitle([`${project.title} Project - ${SITE_NAME}`, `${project.title} Project | AI Engineering`, `${project.title} Project`]);
}
function projectDescription(project) {
  const facts = `${countLabel(project.stages.length, 'stage', 'stages')}, about ${countLabel(project.hours, 'hour', 'hours')}, in ${listText(project.languages)}.`;
  const lead = /[.!?]$/.test(project.tagline.trim()) ? project.tagline.trim() : `${project.tagline.trim()}.`;
  return [`${lead} A free project with tests for every stage: ${facts}`, `${lead} ${facts}`, lead].find(text => text.length <= DESCRIPTION_LIMIT) || clip(lead);
}
function lessonTitle(root, lessonPath) {
  try {
    const heading = /^#\s+(.+)$/m.exec(fs.readFileSync(path.join(root, lessonPath, 'docs', 'en.md'), 'utf8'));
    return heading ? heading[1].trim() : '';
  } catch (_) {
    return '';
  }
}
function projectLessons(project, root = ROOT) {
  const lessons = new Map();
  const add = (lessonPath, title) => {
    const href = lessonCleanPath(lessonPath);
    if (!href || lessons.has(lessonPath)) return;
    const name = lessonTitle(root, lessonPath);
    if (name) lessons.set(lessonPath, { path: lessonPath, href, title: title || name });
  };
  for (const item of project.prerequisites || []) if (item && typeof item === 'object') add(String(item.path || '').replace(/\/+$/, ''), item.title);
  const docs = [path.join(root, project.readme)].concat(project.stages.map(stage => path.join(root, stage.doc)));
  for (const file of docs.filter(fs.existsSync)) {
    for (const match of fs.readFileSync(file, 'utf8').matchAll(/phases\/\d\d-[a-z0-9-]+\/\d\d-[a-z0-9-]+/g)) add(match[0], '');
  }
  return [...lessons.values()];
}
function stageLanguages(stage) {
  return String(stage.language || '').split('+').filter(Boolean).map(language => LANGUAGE_NAMES[language.trim().toLowerCase()] || language.trim());
}
function sourceBadge(project) {
  if (project.source !== 'community') return '<span class="pj-badge core">core</span>';
  return `<span class="pj-badge community">${escapeHtml(project.author && project.author.github ? `@${project.author.github}` : 'community')}</span>`;
}
function heroHtml(project, level, lessons) {
  const requirements = (project.prerequisites || []).filter(item => typeof item === 'string' && item.trim());
  const learn = lessons.map(lesson => `<li><a href="${lesson.href}">${escapeHtml(lesson.title)}</a></li>`).concat(requirements.map(item => `<li>${escapeHtml(item)}</li>`)).join('');
  const why = { ...(project.languageWhy || {}) };
  for (const item of project.languageReasons || []) why[item.language] = item.why;
  const whyHtml = Object.keys(why).map(language => `<li><span class="pj-lang" data-lang="${escapeHtml(language.toLowerCase())}">${escapeHtml(language)}</span> ${escapeHtml(why[language])}</li>`).join('');
  const useful = (project.usefulFor || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');
  const skills = (project.skills || []).map(skill => `<span class="pj-skill">${escapeHtml(skill)}</span>`).join(' ');
  const block = (label, body) => (body ? `<div class="pj-side-block"><div class="pj-eyebrow">${label}</div>${body}</div>` : '');
  return '<div class="pj-hero-grid"><div>'
    + `<div class="pj-eyebrow">LEVEL ${project.level} · ${escapeHtml(level.name.toUpperCase())}</div>`
    + `<h1>${escapeHtml(project.title)}</h1>`
    + `<p class="pj-lede">${escapeHtml(project.summary)}</p>`
    + `<div class="pj-meta-row"><span>${countLabel(project.stages.length, 'stage', 'stages')}</span> <span>~${countLabel(project.hours, 'hour', 'hours')}</span> <span>${escapeHtml(project.languages.join(', '))}</span> ${sourceBadge(project)}</div>`
    + (skills ? `<div class="pj-skills">${skills}</div>` : '')
    + '</div><div class="pj-hero-side">'
    + block('YOU END UP WITH', project.youWillBuild ? `<p>${escapeHtml(project.youWillBuild)}</p>` : '')
    + block('USEFUL FOR', useful ? `<ul>${useful}</ul>` : '')
    + block('LEARN FIRST', learn ? `<ul>${learn}</ul>` : '')
    + block('WHY THESE LANGUAGES', whyHtml ? `<ul class="pj-why">${whyHtml}</ul>` : '')
    + '</div></div>';
}
function outlineHtml(project, lessons, related, repo) {
  const stages = project.stages.map(stage => {
    const meta = [stage.difficulty, `~${countLabel(stage.hours, 'hour', 'hours')}`, stageLanguages(stage).join(' + ')].filter(Boolean).join(' · ');
    const concepts = (stage.concepts || []).map(concept => `<span class="pj-skill">${escapeHtml(concept)}</span>`).join(' ');
    return `<li><div class="pj-step-head"><span class="pj-step-n" aria-hidden="true" data-markdown-ignore>${String(stage.number).padStart(2, '0')}</span><h3>${escapeHtml(stage.title)}</h3></div>`
      + `<p>${escapeHtml(stage.summary)}</p><div><p class="pj-small">${escapeHtml(meta)}</p>${concepts ? `<div class="pj-skills">${concepts}</div>` : ''}</div></li>`;
  }).join('');
  const lessonList = lessons.length ? `<h3>Lessons this project uses</h3><ul class="pj-checklist">${lessons.map(lesson => `<li><a href="${lesson.href}">${escapeHtml(lesson.title)}</a></li>`).join('')}</ul>` : '';
  const relatedList = related.length ? `<h3>Build these projects first</h3><ul class="pj-checklist">${related.map(other => `<li><a href="${projectPath(other.id)}">${escapeHtml(other.title)}</a></li>`).join('')}</ul>` : '';
  return `<section class="pj-container pj-section" id="pjOutline" aria-labelledby="pjOutlineTitle">`
    + `<div class="pj-section-heading"><div><div class="pj-eyebrow">PROJECT OUTLINE</div><h2 id="pjOutlineTitle">${escapeHtml(project.title)} in ${countLabel(project.stages.length, 'stage', 'stages')}</h2></div><p>${escapeHtml(project.tagline)}</p></div>`
    + `<ol class="pj-steps">${stages}</ol>${lessonList}${relatedList}`
    + `<p class="pj-small"><a href="/projects">All projects</a> · <a href="/catalog">Course catalog</a> · <a href="${escapeHtml(repo)}/tree/main/${escapeHtml(project.path)}" target="_blank" rel="noopener">Source on GitHub</a></p>`
    + '</section>';
}
function projectJsonLd(project, level, lessons, title, description) {
  const url = ORIGIN + projectPath(project.id);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        '@id': `${url}#project`,
        name: project.title,
        headline: title,
        description,
        url,
        learningResourceType: 'Project',
        educationalLevel: level.name,
        timeRequired: `PT${Math.round(project.hours)}H`,
        inLanguage: 'en',
        isAccessibleForFree: true,
        ...((project.skills || []).length ? { teaches: project.skills } : {}),
        hasPart: project.stages.map(stage => ({ '@type': 'LearningResource', name: stage.title, description: stage.summary })),
        ...(lessons.length ? { isBasedOn: lessons.map(lesson => ({ '@type': 'LearningResource', name: lesson.title, url: ORIGIN + lesson.href })) } : {}),
        isPartOf: { '@type': 'Course', name: SITE_NAME, url: ORIGIN },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [['Home', `${ORIGIN}/`], ['Projects', `${ORIGIN}/projects`], [project.title, url]].map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item })),
      },
    ],
  };
}
function replaceOnce(html, pattern, replacement, label) {
  const matches = html.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`)) || [];
  ensure(matches.length === 1, `project.html: expected one ${label}, found ${matches.length}`);
  return html.replace(pattern, () => replacement);
}
function cardTagsFor(project, cards) {
  const key = `project/${project.id}`;
  const spec = cards && Object.prototype.hasOwnProperty.call(cards, key) ? cards[key] : null;
  if (spec) {
    const { cardTags, cardUrl } = require('../lib/og-cards');
    return cardTags(cardUrl('project', project.id, spec), spec);
  }
  const image = `${ORIGIN}/og/project/${project.id}.png`;
  return [`<meta property="og:image" content="${image}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', '<meta name="twitter:card" content="summary_large_image">', `<meta name="twitter:image" content="${image}">`];
}
function projectPage(project, data, template, options = {}) {
  const root = options.root || ROOT;
  const level = data.levels.find(entry => entry.level === project.level) || { name: `Level ${project.level}` };
  const lessons = project.lessons || projectLessons(project, root);
  const ready = new Map(data.projects.map(entry => [entry.id, entry]));
  const related = (project.prerequisiteProjects || []).map(id => ready.get(id)).filter(Boolean);
  const title = projectTitle(project);
  const description = projectDescription(project);
  const href = projectPath(project.id);
  const canonical = ORIGIN + href;
  const head = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${canonical}">`,
    '<meta property="og:type" content="article">',
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    ...cardTagsFor(project, options.cards),
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<script type="application/ld+json">${jsonForHtml(projectJsonLd(project, level, lessons, title, description))}</script>`,
  ].join('\n  ');
  let html = template;
  html = replaceOnce(html, /<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <base href="/">', 'viewport tag');
  html = replaceOnce(html, /<title>[\s\S]*?<meta name="twitter:image:alt"[^>]*>/, head, 'head block');
  html = replaceOnce(html, /<body data-projects-page="project">/, `<body data-projects-page="project" data-project-id="${project.id}">`, 'body tag');
  html = replaceOnce(html, /<a href="#main" class="skip-link">/, `<a href="${href}#main" class="skip-link" onclick="this.href=location.pathname+location.search+'#main'">`, 'skip link');
  html = replaceOnce(html, /<div class="pj-container pj-breadcrumb">[\s\S]*?<\/div>/, `<nav class="pj-container pj-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/projects">Projects</a><span>/</span><span id="pjCrumb" aria-current="page">${escapeHtml(project.title)}</span></nav>`, 'breadcrumb');
  html = replaceOnce(html, /<section class="pj-container pj-project-hero" id="pjProjectHero"[^>]*>[\s\S]*?<\/section>/, `<section class="pj-container pj-project-hero" id="pjProjectHero">${heroHtml(project, level, lessons)}</section>`, 'hero');
  html = replaceOnce(html, /(?=<section class="pj-container pj-section pj-certificate")/, `${outlineHtml(project, lessons, related, data.repo)}\n    `, 'certificate section');
  return html;
}
function writeProjectPages(data, options = {}) {
  const root = options.root || ROOT;
  const siteDir = options.siteDir || path.join(root, 'site');
  const outDir = path.join(siteDir, PAGE_DIR);
  const template = fs.readFileSync(path.join(siteDir, 'project.html'), 'utf8');
  const { cleanHtml } = require('./clean-urls');
  const { versionHtml } = require('./version-assets');
  const pages = new Set(fs.readdirSync(siteDir).filter(name => name.endsWith('.html') && name !== '404.html').map(name => name.slice(0, -5)));
  const cardsFile = path.join(siteDir, 'og-cards.json');
  const cards = fs.existsSync(cardsFile) ? readJson(cardsFile).cards : null;
  const versions = new Map();
  fs.mkdirSync(outDir, { recursive: true });
  const markdownDir = path.join(siteDir, 'agent-pages', 'projects');
  fs.rmSync(markdownDir, { recursive: true, force: true });
  fs.mkdirSync(markdownDir, { recursive: true });
  const keep = new Set(data.projects.map(project => `${project.id}.html`));
  for (const name of fs.readdirSync(outDir)) if (name.endsWith('.html') && !keep.has(name)) fs.unlinkSync(path.join(outDir, name));
  let versioned = options.version !== false;
  for (const project of data.projects) {
    let html = cleanHtml(projectPage(project, data, template, { root, cards }), pages);
    if (versioned) {
      try {
        html = versionHtml(html, siteDir, versions);
      } catch (error) {
        versioned = false;
        console.warn(`project pages: asset versions skipped (${error.code === 'ENOENT' ? `${path.basename(error.path)} is not built yet` : error.message})`);
      }
    }
    fs.writeFileSync(path.join(outDir, `${project.id}.html`), html, 'utf8');
    const note = `Project files: ${data.repo}/tree/main/projects/${project.id}. The full brief in Markdown: GET ${ORIGIN}/api/v1/resource?path=projects/${project.id}`;
    fs.writeFileSync(path.join(markdownDir, `${project.id}.md`), documentMarkdown(html, ORIGIN + projectPath(project.id), { note }), 'utf8');
  }
  return data.projects.length;
}
function catalogLadderHtml(data) {
  return data.levels.map(level => {
    const cards = data.projects.filter(project => project.level === level.level).map(project => `<a class="pj-card is-ready" href="${projectPath(project.id)}">`
      + `<div class="pj-card-top">${sourceBadge(project)}<span class="pj-card-meta">${countLabel(project.stages.length, 'stage', 'stages')} · ~${Number(project.hours).toLocaleString('en')}h</span></div>`
      + `<h3>${escapeHtml(project.title)}</h3><p>${escapeHtml(project.tagline)}</p></a>`).join('');
    if (!cards) return '';
    return `<section class="pj-level" aria-label="Level ${level.level}"><header class="pj-level-head"><div class="pj-level-n">${level.level}</div><div><h3>${escapeHtml(level.name)}</h3><p>${escapeHtml(level.summary)}</p></div></header>`
      + `<div class="pj-level-cards">${cards}</div></section>`;
  }).join('');
}
function writeCatalogLinks(data, siteDir) {
  const file = path.join(siteDir, 'projects.html');
  const html = fs.readFileSync(file, 'utf8');
  const pattern = /(<div class="pj-ladder" id="pjLadder" aria-live="polite">)[\s\S]*?(<\/div>\s*<\/section>\s*<section class="pj-container pj-section" id="submit")/;
  ensure(pattern.test(html), 'projects.html: project ladder not found');
  const output = html.replace(pattern, (_, open, close) => open + catalogLadderHtml(data) + close);
  if (output !== html) fs.writeFileSync(file, output, 'utf8');
}

function main() {
  const data = buildData({ strict: process.argv.includes('--strict') });
  bundleContent(data, ROOT, __dirname);
  fs.writeFileSync(path.join(__dirname, 'projects-data.js'), `window.AIFS_PROJECTS = ${JSON.stringify(data, null, 2)};\n`);
  const pages = writeProjectPages(data, { root: ROOT, siteDir: __dirname });
  if (process.env.VERCEL || process.argv.includes('--catalog-links')) writeCatalogLinks(data, __dirname);
  console.log(`projects-data.js: ${data.projects.length} ready, ${data.planned.length} planned; wrote ${pages} project pages to site/${PAGE_DIR}/`);
}
if (require.main === module) {
  try { main(); } catch (error) { console.error(`projects build: ${error.message}`); process.exitCode = 1; }
}
module.exports = { buildData, loadProject, bundleContent, within, localPath, LEVELS, projectPath, projectTitle, projectDescription, writeProjectPages, writeCatalogLinks };
