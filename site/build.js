#!/usr/bin/env node
/**
 * Build script for AI Engineering from Scratch website.
 * Parses README.md, ROADMAP.md, and glossary/terms.md from the repo root
 * and generates data.js with all phase/lesson/glossary data.
 *
 * Run: node site/build.js
 * Called automatically by GitHub Actions on every push.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { buildData: buildProjectData, projectPath } = require('./build-projects.js');
const { normalizeWhitespace, wordCount, truncateWords, seoTitleFor, descriptionFromParts, lessonDocumentSeo } = require('../lib/lesson-document');
const { TRANSLATION_LANGUAGES, TRANSLATION_SOURCE, NATIVE_NAMES, isIndexedLanguage } = require('../lib/lesson-translations');
const { socialCards } = require('../lib/og-cards');
const { phaseHubPath, phaseLabel, glossaryLookupKey, lessonCleanPath } = require('../lib/hub-routes');
const { writeHubs } = require('./build-hubs.js');
const { lessonDates, pathDates, headingDates } = require('./build-dates.js');
const { courseFacts, syncFacts } = require('./course-facts.js');
const { syncHomeProof } = require('./home-proof.js');
const { writeLandscape } = require('./build-landscape.js');
const { writeCheatsheets, loadTopics, coverage } = require('./build-cheatsheets.js');
const { writePractice } = require('./build-practice.js');
const { writePlayground } = require('./build-playground.js');
const { writeLessonCode } = require('./build-lessons.js');
const { writeInterviews } = require('./build-interviews.js');
const { writeCompare } = require('./build-compare.js');
const { writeCredits, syncMenuTotal } = require('./build-credits.js');
const { lessonNumber } = require('./catalog.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const README_PATH = path.join(REPO_ROOT, 'README.md');
const ROADMAP_PATH = path.join(REPO_ROOT, 'ROADMAP.md');
const GLOSSARY_PATH = path.join(REPO_ROOT, 'glossary', 'terms.md');
const OUTPUT_PATH = path.join(__dirname, 'data.js');
const CERTIFICATIONS_PATH = path.join(REPO_ROOT, 'certifications');
const CERTIFICATION_OUTPUT_PATH = path.join(__dirname, 'certification-data.js');
const FIGURE_MANIFEST_OUTPUT_PATH = path.join(__dirname, 'figure-manifest.js');
const LESSON_SEO_OUTPUT_PATH = path.join(__dirname, 'lesson-seo.json');
const CERTIFICATION_SEO_OUTPUT_PATH = path.join(__dirname, 'certification-seo.json');
const TRANSLATION_COVERAGE_PATH = path.join(__dirname, 'translation-coverage.json');
const SOCIAL_CARDS_OUTPUT_PATH = path.join(__dirname, 'og-cards.json');
const SEO_MANIFEST_VERSION = 1;
const CATALOG_DISCOVERY_START = '<!-- GENERATED:LESSON-DISCOVERY:START -->';
const CATALOG_DISCOVERY_END = '<!-- GENERATED:LESSON-DISCOVERY:END -->';
const CERTIFICATION_DISCOVERY_START = '<!-- GENERATED:CERTIFICATION-DISCOVERY:START -->';
const CERTIFICATION_DISCOVERY_END = '<!-- GENERATED:CERTIFICATION-DISCOVERY:END -->';
const GLOSSARY_JSONLD_START = '<!-- GENERATED:GLOSSARY-JSONLD:START -->';
const GLOSSARY_JSONLD_END = '<!-- GENERATED:GLOSSARY-JSONLD:END -->';
const GLOSSARY_INDEX_START = '<!-- GENERATED:GLOSSARY-INDEX:START -->';
const GLOSSARY_INDEX_END = '<!-- GENERATED:GLOSSARY-INDEX:END -->';
const SPONSORS_SOURCE_PATH = path.join(REPO_ROOT, 'SPONSORS.md');
const SPONSORS_PAGE_START = '<!-- GENERATED:SPONSORS:START -->';
const SPONSORS_PAGE_END = '<!-- GENERATED:SPONSORS:END -->';
const SPONSOR_TAG_ATTRIBUTES = {
  a: ['href'],
  picture: [],
  source: ['media', 'srcset'],
  img: ['src', 'alt', 'width', 'height'],
};

// Registration order is public behavior. Later providers intentionally replace
// selected legacy figures, including figures-tools3.js -> figures-mcp.js.
const FIGURE_PROVIDER_ORDER = [
  'figures.js',
  'figures-math.js',
  'figures-ml.js',
  'figures-dl.js',
  'figures-vision-speech.js',
  'figures-transformers.js',
  'figures-genai-rl.js',
  'figures-llms-systems.js',
  'figures-agents-alignment.js',
  'figures-math2.js',
  'figures-nlp2.js',
  'figures-llms2.js',
  'figures-infra.js',
  'figures-frontier.js',
  'figures-llmeng.js',
  'figures-multimodal.js',
  'figures-agents2.js',
  'figures-alignment2.js',
  'figures-foundations2.js',
  'figures-capstone-a.js',
  'figures-capstone-b.js',
  'figures-agents3.js',
  'figures-nlp3.js',
  'figures-cv2.js',
  'figures-llms3.js',
  'figures-autonomous2.js',
  'figures-swarms2.js',
  'figures-infra2.js',
  'figures-systems3.js',
  'figures-capstone-c.js',
  'figures-capstone-d.js',
  'figures-cv3.js',
  'figures-speech2.js',
  'figures-multimodal2.js',
  'figures-tools2.js',
  'figures-agents4.js',
  'figures-swarms3.js',
  'figures-genai3.js',
  'figures-misc2.js',
  'figures-history.js',
  'figures-capstone-e.js',
  'figures-capstone-f.js',
  'figures-capstone-g.js',
  'figures-capstone-h.js',
  'figures-capstone-i.js',
  'figures-alignment3.js',
  'figures-alignment4.js',
  'figures-workbench.js',
  'figures-tools3.js',
  'figures-mcp.js',
  'figures-setup.js',
  'figures-foundations3.js',
  'figures-visaudio4.js',
  'figures-nlp5.js',
  'figures-llmstack5.js',
  'figures-autoswarm5.js',
  'figures-infra4.js',
  'figures-claude-certifications.js',
];

const GITHUB_BASE = 'https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/';
const GITHUB_BLOB_BASE = 'https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/';
const SITE_ORIGIN = 'https://aiengineeringfromscratch.com';

// GITHUB_BASE lesson url -> site path "phases/<phase>/<lesson>"
function lessonPath(url) {
  if (!url) return null;
  const m = url.match(/(phases\/[^/]+\/[^/]+)\/?$/);
  return m ? m[1] : null;
}

// ─── Parse ROADMAP.md for lesson statuses ────────────────────────────
function parseRoadmap(content) {
  const statuses = {}; // { "Phase 0": { phaseStatus, lessons: { "Dev Environment": "complete" } } }
  let currentPhase = null;
  let currentPhaseStatus = null;

  for (const line of content.split(/\r?\n/)) {
    // Match phase headers like: ## Phase 0: Setup & Tooling — ✅
    const phaseMatch = line.match(/^##\s+Phase\s+(\d+).*?—\s*(✅|🚧|⬚)/);
    if (phaseMatch) {
      const phaseId = parseInt(phaseMatch[1]);
      const statusEmoji = phaseMatch[2];
      currentPhaseStatus = statusEmoji === '✅' ? 'complete' : statusEmoji === '🚧' ? 'in-progress' : 'planned';
      currentPhase = `Phase ${phaseId}`;
      statuses[currentPhase] = { phaseStatus: currentPhaseStatus, lessons: {} };
      continue;
    }

    // Match lesson rows like: | 01 | Dev Environment | ✅ |
    if (currentPhase) {
      const lessonMatch = line.match(/^\|\s*\d+\s*\|\s*(.+?)\s*\|\s*(✅|🚧|⬚)\s*\|/);
      if (lessonMatch) {
        const lessonName = lessonMatch[1].trim();
        const statusEmoji = lessonMatch[2];
        const status = statusEmoji === '✅' ? 'complete' : statusEmoji === '🚧' ? 'in-progress' : 'planned';
        statuses[currentPhase].lessons[lessonName] = status;
      }
    }
  }

  return statuses;
}

// ─── Parse README.md for phases and lessons ──────────────────────────
function parseReadme(content, roadmapStatuses) {
  const phases = [];

  // Split into phase blocks
  // Phase 0 is in a <table> block, phases 1-19 are in <details> blocks
  // We'll parse line by line to extract phase headers and lesson tables

  const lines = content.split(/\r?\n/);
  let currentPhase = null;
  let inLessonTable = false;
  let isCapstoneTable = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Match Phase header - multiple formats supported:
    // Old: ### Phase 0: Setup & Tooling `12 lessons`
    // Old: <summary><strong>Phase 1: Math Foundations</strong> <code>22 lessons</code> ... <em>Description</em></summary>
    // New: ### ![](https://img.shields.io/badge/Phase_0-Setup_&_Tooling-95A5A6?style=for-the-badge) `12 lessons`
    // New: <summary><b>🟣 Phase 1 — Math Foundations</b> &nbsp;<code>22 lessons</code>&nbsp; <em>Description</em></summary>
    const phaseHeaderMatch =
      line.match(/###\s+Phase\s+(\d+):\s+(.+?)\s*`(\d+)\s+lessons?`/) ||
      line.match(/###\s+!\[\]\([^)]*?Phase[_\s]+(\d+)[-_]([^?)]+?)-[A-F0-9]{6}[^)]*\)\s*`(\d+)\s+lessons?`/i);
    const detailsHeaderMatch =
      line.match(/<summary><strong>Phase\s+(\d+):\s+(.+?)<\/strong>\s*<code>(\d+)\s+(?:lessons?|projects?)<\/code>.*?<em>(.*?)<\/em>/) ||
      line.match(/<summary>\s*<b>\s*(?:[^\w\s]+\s+)?Phase\s+(\d+)\s*[—\-:]\s*(.+?)<\/b>.*?<code>(\d+)\s+(?:lessons?|projects?)<\/code>.*?<em>(.*?)<\/em>/);

    if (phaseHeaderMatch) {
      const [, idStr, rawName] = phaseHeaderMatch;
      const id = parseInt(idStr);
      const name = rawName.replace(/_/g, ' ').trim();
      // Look for the description on the next line (blockquote)
      let desc = '';
      for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
        if (lines[j].startsWith('>')) {
          desc = lines[j].replace(/^>\s*/, '').trim();
          break;
        }
      }
      const roadmapKey = `Phase ${id}`;
      const phaseStatus = roadmapStatuses[roadmapKey]?.phaseStatus || 'planned';
      currentPhase = { id, name: name.trim(), status: phaseStatus, desc, lessons: [] };
      phases.push(currentPhase);
      inLessonTable = false;
      continue;
    }

    if (detailsHeaderMatch) {
      const [, idStr, name, , desc] = detailsHeaderMatch;
      const id = parseInt(idStr);
      const roadmapKey = `Phase ${id}`;
      const phaseStatus = roadmapStatuses[roadmapKey]?.phaseStatus || 'planned';
      currentPhase = { id, name: name.trim(), status: phaseStatus, desc: desc?.trim() || '', lessons: [] };
      phases.push(currentPhase);
      inLessonTable = false;
      continue;
    }

    // Detect start of lesson table
    if (currentPhase && line.match(/^\|\s*#\s*\|\s*Lesson/)) {
      inLessonTable = true;
      isCapstoneTable = false;
      continue;
    }

    // Skip table separator
    if (inLessonTable && line.match(/^\|[\s:|-]+\|$/)) {
      continue;
    }

    // Parse lesson rows
    if (inLessonTable && currentPhase && line.startsWith('|')) {
      // | 01 | [Dev Environment](phases/00-setup-and-tooling/01-dev-environment/) | Build | Python, Node, Rust |
      // | 02 | Multi-Layer Networks & Forward Pass | Build | Python |
      const cols = line.split('|').map(c => c.trim()).filter(c => c.length > 0);
      if (cols.length >= 4) {
        const lessonCol = cols[1];
        const typeRaw = cols[2];
        const langRaw = cols[3];

        // Type may be plain ("Build") or a shield image: ![Build](https://...)
        const typeBadgeMatch = typeRaw.match(/!\[([^\]]+)\]/);
        const type = typeBadgeMatch ? typeBadgeMatch[1] : typeRaw;

        // Lang may be plain ("Python, Rust") or emoji flags (🐍 🟦 🦀 🟣 ⚛️)
        const EMOJI_LANG = {
          '🐍': 'Python',
          '🟦': 'TypeScript',
          '🦀': 'Rust',
          '🟣': 'Julia',
          '⚛️': 'React',
          '⚛': 'React',
        };
        let lang = langRaw;
        if (/[\uD800-\uDBFF\u2600-\u27BF\u1F300-\u1FAFF]/.test(langRaw) || /[🐍🟦🦀🟣⚛]/u.test(langRaw)) {
          const tokens = Array.from(langRaw)
            .map(ch => EMOJI_LANG[ch])
            .filter(Boolean);
          if (tokens.length) lang = [...new Set(tokens)].join(', ');
          else if (langRaw.trim() === '—' || langRaw.trim() === '-') lang = '';
        }
        if (lang === '—' || lang === '-') lang = '';

        // Check if lesson has a link (meaning it has content)
        const linkMatch = lessonCol.match(/\[(.+?)\]\((.+?)\)/);
        let lessonName, url;
        if (linkMatch) {
          lessonName = linkMatch[1];
          const relativePath = linkMatch[2];
          url = GITHUB_BASE + relativePath.replace(/^\//, '');
        } else {
          lessonName = lessonCol;
          url = null;
        }

        // Get status from roadmap
        const roadmapKey = `Phase ${currentPhase.id}`;
        const roadmapPhase = roadmapStatuses[roadmapKey];
        let status = 'planned';
        if (roadmapPhase) {
          // Try to find matching lesson by fuzzy match
          const lessonNameClean = lessonName.replace(/[-–—:]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
          for (const [rName, rStatus] of Object.entries(roadmapPhase.lessons)) {
            const rNameClean = rName.replace(/[-–—:]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
            if (rNameClean.includes(lessonNameClean) || lessonNameClean.includes(rNameClean) ||
                rNameClean.split(' ').slice(0, 3).join(' ') === lessonNameClean.split(' ').slice(0, 3).join(' ')) {
              status = rStatus;
              break;
            }
          }
        }

        // If it has a link, it's at least complete (override roadmap if needed)
        if (url && status === 'planned') {
          status = 'complete';
        }

        // Capstone tables use the middle column for prerequisite phase tokens
        // (e.g., "P11 P13 P14"), not a Build/Learn enum. Keep `type` on the
        // Build/Learn axis so CSS selectors (data-type="Build"/"Learn") stay
        // valid, and emit the prereq string in a dedicated `combines` field.
        const lessonEntry = {
          name: lessonName.trim(),
          status,
          type: isCapstoneTable ? 'Capstone' : type.trim(),
          lang: lang.trim() || '—',
          ...(isCapstoneTable && { combines: type.trim() }),
          ...(url && { url }),
        };
        currentPhase.lessons.push(lessonEntry);
      }
    }

    // End of table
    if (inLessonTable && (line.match(/<\/td>/) || line.match(/<\/details>/) || (line.trim() === '' && i + 1 < lines.length && !lines[i + 1].startsWith('|')))) {
      inLessonTable = false;
    }

    // Also detect capstone table format (# | Project | Combines | Lang)
    if (currentPhase && line.match(/^\|\s*#\s*\|\s*Project/)) {
      inLessonTable = true;
      isCapstoneTable = true;
      continue;
    }
  }

  return phases;
}

// ─── Parse focused learning paths ────────────────────────────────────
// A learning path is an ordered overlay on the canonical PHASES data. The
// manifest owns intent and pacing; README owns the lesson title and URL.
function parseLearningPaths(repoRoot = REPO_ROOT, phases = []) {
  const learningPathsDir = path.join(repoRoot, 'learning-paths');
  if (!fs.existsSync(learningPathsDir)) return [];

  const lessonsByPath = new Map();
  for (const phase of phases) {
    for (const lesson of phase.lessons || []) {
      const canonicalPath = lessonPath(lesson.url);
      if (!canonicalPath) continue;
      lessonsByPath.set(canonicalPath, {
        title: lesson.name,
        phaseId: phase.id,
        phaseName: phase.name,
        type: lesson.type,
        lang: lesson.lang,
      });
    }
  }

  const manifests = fs.readdirSync(learningPathsDir)
    .filter(file => file.endsWith('.json'))
    .sort();
  const ids = new Set();

  return manifests.map(file => {
    const manifestPath = path.join(learningPathsDir, file);
    const manifest = readJson(manifestPath, `learning path ${file}`);
    const id = String(manifest.id || path.basename(file, '.json')).trim();
    if (!id) throw new Error(`Learning path ${file} needs an id`);
    if (ids.has(id)) throw new Error(`Duplicate learning path id: ${id}`);
    ids.add(id);

    const prerequisiteIds = new Set();
    const prerequisites = (Array.isArray(manifest.prerequisites) ? manifest.prerequisites : [])
      .map((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          throw new Error(`Learning path ${id} prerequisite ${index + 1} must be an object`);
        }
        const normalized = { ...entry };
        if (!Object.prototype.hasOwnProperty.call(normalized, 'id')) return normalized;
        const checkId = String(normalized.id || '').trim();
        if (!checkId) {
          throw new Error(`Learning path ${id} prerequisite ${index + 1} has an empty id`);
        }
        if (prerequisiteIds.has(checkId)) {
          throw new Error(`Learning path ${id} repeats prerequisite id: ${checkId}`);
        }
        prerequisiteIds.add(checkId);
        normalized.id = checkId;
        return normalized;
      });

    function normalizePrerequisiteChecks(value, lessonPath) {
      if (value === undefined) return [];
      if (!Array.isArray(value)) {
        throw new Error(`Learning path ${id} lesson ${lessonPath} prerequisiteChecks must be an array`);
      }
      const seen = new Set();
      return value.map(rawId => {
        if (typeof rawId !== 'string' || !rawId.trim()) {
          throw new Error(`Learning path ${id} lesson ${lessonPath} has an invalid prerequisite check id`);
        }
        const checkId = rawId.trim();
        if (seen.has(checkId)) {
          throw new Error(`Learning path ${id} lesson ${lessonPath} repeats prerequisite check: ${checkId}`);
        }
        if (!prerequisiteIds.has(checkId)) {
          throw new Error(`Learning path ${id} lesson ${lessonPath} references an unknown prerequisite check: ${checkId}`);
        }
        seen.add(checkId);
        return checkId;
      });
    }

    function normalizePrerequisitePaths(value, lessonPath) {
      if (value === undefined) return [];
      if (!Array.isArray(value)) {
        throw new Error(`Learning path ${id} lesson ${lessonPath} prerequisitePaths must be an array`);
      }
      const seen = new Set();
      return value.map(rawPath => {
        if (typeof rawPath !== 'string') {
          throw new Error(`Learning path ${id} lesson ${lessonPath} has an invalid prerequisite path`);
        }
        const prerequisitePath = rawPath.replace(/^\/+|\/+$/g, '');
        if (!prerequisitePath) {
          throw new Error(`Learning path ${id} lesson ${lessonPath} has an invalid prerequisite path`);
        }
        if (seen.has(prerequisitePath)) {
          throw new Error(`Learning path ${id} lesson ${lessonPath} repeats prerequisite path: ${prerequisitePath}`);
        }
        seen.add(prerequisitePath);
        return prerequisitePath;
      });
    }

    function normalizeEntry(entry, index, required) {
      const source = typeof entry === 'string' ? { path: entry } : { ...(entry || {}) };
      const canonicalPath = String(source.path || '').replace(/^\/+|\/+$/g, '');
      if (!canonicalPath) {
        throw new Error(`Learning path ${id} has a lesson without a path`);
      }
      const lesson = lessonsByPath.get(canonicalPath);
      if (!lesson) {
        throw new Error(`Learning path ${id} references an unknown lesson: ${canonicalPath}`);
      }
      return {
        ...source,
        order: Number.isFinite(Number(source.order)) ? Number(source.order) : index + 1,
        path: canonicalPath,
        title: lesson.title,
        phaseId: lesson.phaseId,
        phaseName: lesson.phaseName,
        type: lesson.type,
        lang: lesson.lang,
        required: required ? source.required !== false : false,
        prerequisiteChecks: normalizePrerequisiteChecks(source.prerequisiteChecks, canonicalPath),
        ...(source.prerequisitePaths !== undefined && {
          prerequisitePaths: normalizePrerequisitePaths(source.prerequisitePaths, canonicalPath),
        }),
      };
    }

    const requiredEntries = Array.isArray(manifest.lessons) ? manifest.lessons : [];
    const optionalEntries = Array.isArray(manifest.optionalLessons) ? manifest.optionalLessons : [];
    if (!requiredEntries.length) throw new Error(`Learning path ${id} needs at least one lesson`);

    const byOrder = (a, b) => a.order - b.order;
    const lessons = requiredEntries
      .map((entry, index) => normalizeEntry(entry, index, true))
      .sort(byOrder);
    const optionalLessons = optionalEntries
      .map((entry, index) => normalizeEntry(entry, index, false))
      .sort(byOrder);
    const seenPaths = new Set();
    for (const entry of lessons.concat(optionalLessons)) {
      if (seenPaths.has(entry.path)) {
        throw new Error(`Learning path ${id} repeats lesson: ${entry.path}`);
      }
      seenPaths.add(entry.path);
    }

    const routeEntries = lessons.concat(optionalLessons);
    const routeIndex = new Map(routeEntries.map((entry, index) => [entry.path, index]));
    const prerequisiteGraph = new Map();
    for (const entry of routeEntries) {
      const prerequisitePaths = Array.isArray(entry.prerequisitePaths)
        ? entry.prerequisitePaths
        : [];
      for (const prerequisitePath of prerequisitePaths) {
        if (!lessonsByPath.has(prerequisitePath)) {
          throw new Error(
            `Learning path ${id} lesson ${entry.path} references an unknown prerequisite path: ${prerequisitePath}`
          );
        }
        if (prerequisitePath === entry.path) {
          throw new Error(`Learning path ${id} lesson ${entry.path} cannot depend on itself`);
        }
      }
      prerequisiteGraph.set(
        entry.path,
        prerequisitePaths.filter(prerequisitePath => routeIndex.has(prerequisitePath))
      );
    }

    const visiting = [];
    const visitingSet = new Set();
    const visited = new Set();
    function visitPrerequisites(lessonPath) {
      if (visitingSet.has(lessonPath)) {
        const cycleStart = visiting.indexOf(lessonPath);
        const cycle = visiting.slice(cycleStart).concat(lessonPath);
        throw new Error(`Learning path ${id} contains a prerequisite cycle: ${cycle.join(' -> ')}`);
      }
      if (visited.has(lessonPath)) return;
      visiting.push(lessonPath);
      visitingSet.add(lessonPath);
      for (const prerequisitePath of prerequisiteGraph.get(lessonPath) || []) {
        visitPrerequisites(prerequisitePath);
      }
      visiting.pop();
      visitingSet.delete(lessonPath);
      visited.add(lessonPath);
    }
    for (const entry of routeEntries) visitPrerequisites(entry.path);

    for (const entry of routeEntries) {
      for (const prerequisitePath of prerequisiteGraph.get(entry.path) || []) {
        if (routeIndex.get(prerequisitePath) >= routeIndex.get(entry.path)) {
          throw new Error(
            `Learning path ${id} lesson ${entry.path} has a forward prerequisite: ${prerequisitePath}`
          );
        }
      }
    }

    return {
      ...manifest,
      id,
      title: String(manifest.title || id).trim(),
      summary: String(manifest.summary || '').trim(),
      estimatedMinutes: Number(manifest.estimatedMinutes || 0),
      prerequisites,
      lessons,
      optionalLessons,
    };
  });
}

// ─── Resolve figure IDs to the provider scripts that register them ─────────
// Lessons are fetched at runtime and translated lessons can retain figure
// fences, so the browser resolves providers from the rendered data-figure IDs.
// The build emits only IDs that are actually used by lesson Markdown.
function collectMarkdownFiles(directory, files = []) {
  if (!fs.existsSync(directory)) return files;
  const entries = fs.readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collectMarkdownFiles(fullPath, files);
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(fullPath);
  }
  return files;
}

function discoverUsedFigureIds(repoRoot = REPO_ROOT) {
  const ids = new Set();
  const roots = [path.join(repoRoot, 'phases'), path.join(repoRoot, 'certifications')];
  for (const root of roots) {
    for (const file of collectMarkdownFiles(root, [])) {
      const markdown = fs.readFileSync(file, 'utf8');
      for (const match of markdown.matchAll(/```figure\s*\r?\n([\s\S]*?)```/g)) {
        const id = match[1].trim().split(/\s+/)[0];
        if (id) ids.add(id);
      }
    }
  }
  return [...ids].sort();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assetVersion(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 12);
}

function discoverFigureProviderOrder(siteDir = __dirname, baseOrder = FIGURE_PROVIDER_ORDER) {
  const known = new Set(baseOrder);
  const additions = fs.readdirSync(siteDir)
    .filter(file => /^figures(?:-[a-z0-9-]+)?\.js$/i.test(file) && !known.has(file))
    .sort((a, b) => a.localeCompare(b));
  return baseOrder.concat(additions);
}

function buildFigureProviderManifest(
  repoRoot = REPO_ROOT,
  siteDir = __dirname,
  providerOrder
) {
  const resolvedProviderOrder = Array.isArray(providerOrder)
    ? providerOrder.slice()
    : discoverFigureProviderOrder(siteDir);
  const providerSources = new Map();
  const providerVersions = {};
  for (const provider of resolvedProviderOrder) {
    const providerPath = path.join(siteDir, provider);
    if (!fs.existsSync(providerPath)) throw new Error(`Missing figure provider: ${provider}`);
    const source = fs.readFileSync(providerPath, 'utf8');
    providerSources.set(provider, source);
    providerVersions[provider] = assetVersion(source);
  }
  const localSource = fs.readFileSync(path.join(siteDir, 'lesson-figures.js'), 'utf8');
  const providersByFigure = {};
  const unresolved = [];
  for (const id of discoverUsedFigureIds(repoRoot)) {
    const quotedId = new RegExp(`['"]${escapeRegExp(id)}['"]`);
    const providers = resolvedProviderOrder.filter(provider => quotedId.test(providerSources.get(provider)));
    if (providers.length) providersByFigure[id] = providers;
    else if (!quotedId.test(localSource)) unresolved.push(id);
  }
  if (unresolved.length) {
    throw new Error(`Figure IDs have no provider: ${unresolved.join(', ')}`);
  }
  return { providerOrder: resolvedProviderOrder, providerVersions, providersByFigure };
}

function syncFigureAssetVersions(siteDir, manifestSource) {
  const lessonPath = path.join(siteDir, 'lesson.html');
  const runtimePath = path.join(siteDir, 'lesson-figures.js');
  if (!fs.existsSync(lessonPath) || !fs.existsSync(runtimePath)) return;

  const versions = {
    'lesson-figures.js': assetVersion(fs.readFileSync(runtimePath, 'utf8')),
    'figure-manifest.js': assetVersion(manifestSource),
  };
  let html = fs.readFileSync(lessonPath, 'utf8');
  for (const [file, version] of Object.entries(versions)) {
    const reference = new RegExp(`(<script src="${escapeRegExp(file)})(?:\\?v=[^"]*)?("></script>)`);
    if (!reference.test(html)) throw new Error(`lesson.html is missing the ${file} script reference`);
    html = html.replace(reference, `$1?v=${version}$2`);
  }
  fs.writeFileSync(lessonPath, html, 'utf8');
}

function serializeFigureProviderManifest(manifest) {
  return '// Auto-generated by build.js from lesson figure fences and provider registrations.\n' +
    '// Provider order is significant: later registrations override earlier ones.\n' +
    `window.AIFS_FIGURE_PROVIDER_ORDER = ${JSON.stringify(manifest.providerOrder, null, 2)};\n` +
    `window.AIFS_FIGURE_PROVIDER_VERSIONS = ${JSON.stringify(manifest.providerVersions, null, 2)};\n` +
    `window.AIFS_FIGURE_PROVIDERS = ${JSON.stringify(manifest.providersByFigure, null, 2)};\n`;
}

function writeFigureManifest(repoRoot = REPO_ROOT, siteDir = __dirname) {
  const manifest = buildFigureProviderManifest(repoRoot, siteDir);
  const output = serializeFigureProviderManifest(manifest);
  const outputPath = siteDir === __dirname
    ? FIGURE_MANIFEST_OUTPUT_PATH
    : path.join(siteDir, 'figure-manifest.js');
  fs.writeFileSync(outputPath, output, 'utf8');
  syncFigureAssetVersions(siteDir, output);
  console.log(`   wrote figure-manifest.js (${Object.keys(manifest.providersByFigure).length} routed figures)`);
  return manifest;
}

// ─── Parse the canonical phase dependency graph from README.md ───────
// The public Mermaid diagram under "The shape of the curriculum" owns the
// phase-level learning path. Keeping the website graph generated from it
// prevents the interactive roadmap from drifting into a second curriculum.
function parseCurriculumPrereqs(content, phases) {
  const section = content.match(/## The shape of the curriculum[\s\S]*?```mermaid\s*\r?\n([\s\S]*?)```/);
  if (!section) throw new Error('README.md is missing the canonical curriculum Mermaid graph');

  const phaseIds = phases.map(phase => phase.id).sort((a, b) => a - b);
  const validIds = new Set(phaseIds);
  const prerequisites = {};
  const children = {};
  const seenEdges = new Set();
  for (const id of phaseIds) {
    prerequisites[id] = [];
    children[id] = [];
  }

  for (const line of section[1].split(/\r?\n/)) {
    const match = line.match(/^\s*P(\d+)(?:\[[^\]]*\])?\s*-->\s*P(\d+)/);
    if (!match) continue;
    const from = Number(match[1]);
    const to = Number(match[2]);
    if (!validIds.has(from) || !validIds.has(to)) {
      throw new Error(`Curriculum edge P${from} -> P${to} references an unknown phase`);
    }
    if (from === to) throw new Error(`Curriculum phase P${from} cannot depend on itself`);
    const key = `${from}-${to}`;
    if (seenEdges.has(key)) throw new Error(`Duplicate curriculum edge P${from} -> P${to}`);
    seenEdges.add(key);
    prerequisites[to].push(from);
    children[from].push(to);
  }

  if (!seenEdges.size) throw new Error('The canonical curriculum Mermaid graph contains no edges');

  const roots = phaseIds.filter(id => prerequisites[id].length === 0);
  if (roots.length !== 1 || roots[0] !== 0) {
    throw new Error(`Curriculum graph must have Phase 0 as its only root; found ${roots.join(', ') || 'none'}`);
  }

  const reached = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const id = queue.shift();
    for (const child of children[id]) {
      if (reached.has(child)) continue;
      reached.add(child);
      queue.push(child);
    }
  }
  const unreachable = phaseIds.filter(id => !reached.has(id));
  if (unreachable.length) {
    throw new Error(`Curriculum graph has unreachable phases: ${unreachable.join(', ')}`);
  }

  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) throw new Error(`Curriculum graph contains a cycle through Phase ${id}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const child of children[id]) visit(child);
    visiting.delete(id);
    visited.add(id);
  }
  visit(0);

  return prerequisites;
}

// ─── Extract lesson summary + keywords from docs/en.md ───────────────
/**
 * Single-pass read of a lesson's docs/en.md.
 *
 * Returns:
 *   summary  — first `> blockquote` line (the lesson's one-liner motto).
 *   keywords — all `### H3` heading texts joined by ' · '.
 *              H3 headings are the densest vocabulary in a lesson doc
 *              (e.g. "Scaled dot-product · Causal masking · KV cache"),
 *              so they extend search coverage without bloating data.js.
 *
 * Both fields are empty strings when the file is absent or has no
 * matching content — expected for planned lessons with no docs yet.
 */
function extractLessonMeta(relPath) {
  const docPath = path.join(REPO_ROOT, relPath, 'docs', 'en.md');
  const result = { summary: '', keywords: '', minutes: 0 };
  try {
    const lines = fs.readFileSync(docPath, 'utf8').split(/\r?\n/);
    const h3s = [];
    for (const raw of lines) {
      const line = raw.trim();
      const time = !result.minutes && /^\*\*Time:\*\*\s*~?\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?)\b/i.exec(line);
      if (time) result.minutes = Math.round(Number(time[1]) * (/^h/i.test(time[2]) ? 60 : 1));
      if (!result.summary && line.startsWith('> ') && line.length > 3) {
        const s = line.slice(2).trim();
        result.summary = s.length > 180 ? s.slice(0, 177) + '…' : s;
      }
      if (line.startsWith('### ')) {
        const heading = line.slice(4).trim();
        if (heading) h3s.push(heading);
      }
    }
    if (h3s.length) result.keywords = h3s.join(' · ');
  } catch (_) {
    // File absent or unreadable — expected for planned lessons.
  }
  return result;
}

function annotateLessonMeta(phases) {
  let summarized = 0, withKeywords = 0;
  const lessonMinutes = {};
  for (const phase of phases) {
    for (const lesson of phase.lessons) {
      if (lesson.url) {
        const relPath = lesson.url.replace(GITHUB_BASE, '').replace(/\/+$/, '');
        const meta = extractLessonMeta(relPath);
        if (meta.summary)  { lesson.summary  = meta.summary;  summarized++;   }
        if (meta.keywords) { lesson.keywords = meta.keywords; withKeywords++; }
        if (meta.minutes) lessonMinutes[relPath] = meta.minutes;
      }
    }
  }
  return { summarized, withKeywords, lessonMinutes };
}

function lessonLocation(lessonPathValue) {
  return lessonCleanPath(lessonPathValue) || `/lesson?path=${encodeURIComponent(lessonPathValue)}`;
}

function canonicalLessonUrl(lessonPathValue) {
  return `${SITE_ORIGIN}${lessonLocation(lessonPathValue)}`;
}

function lessonHref(lessonPathValue) {
  return `lesson?path=${encodeURIComponent(lessonPathValue)}`;
}

function canonicalCertificationUrl(trackId) {
  return `${SITE_ORIGIN}/certification?id=${encodeURIComponent(trackId)}`;
}

function certificationHref(trackId) {
  return `certification?id=${encodeURIComponent(trackId)}`;
}

function lessonLink(entry) {
  return entry ? {
    path: entry.path,
    title: entry.title,
    canonicalUrl: entry.canonicalUrl,
  } : null;
}

function disambiguateDuplicateSeoTitles(entries) {
  const entriesByTitle = new Map();
  for (const entry of entries) {
    const matches = entriesByTitle.get(entry.seoTitle) || [];
    matches.push(entry);
    entriesByTitle.set(entry.seoTitle, matches);
  }
  for (const matches of entriesByTitle.values()) {
    if (matches.length < 2) continue;
    for (const entry of matches) {
      const qualifier = entry.context.kind === 'course'
        ? entry.context.phaseName
        : entry.context.programName;
      entry.seoTitle = seoTitleFor(`${entry.title} - ${qualifier}`);
    }
    if (new Set(matches.map(entry => entry.seoTitle)).size !== matches.length) {
      throw new Error(`Could not disambiguate duplicate SEO title: ${matches[0].title}`);
    }
  }
}

function buildSeoManifests(phases, certifications, learningPaths = []) {
  const learningPathIdsByLesson = new Map();
  for (const learningPath of learningPaths) {
    for (const lesson of (learningPath.lessons || []).concat(learningPath.optionalLessons || [])) {
      if (!lesson || !lesson.path) continue;
      const ids = learningPathIdsByLesson.get(lesson.path) || [];
      if (!ids.includes(learningPath.id)) ids.push(learningPath.id);
      learningPathIdsByLesson.set(lesson.path, ids);
    }
  }
  const fromTrackIdsByLesson = new Map();
  for (const track of certifications.tracks || []) {
    for (const lesson of track.lessons || []) {
      if (!lesson || !lesson.path || lesson.path.startsWith('certifications/')) continue;
      const ids = fromTrackIdsByLesson.get(lesson.path) || [];
      if (!ids.includes(track.id)) ids.push(track.id);
      fromTrackIdsByLesson.set(lesson.path, ids);
    }
  }

  const courseEntries = [];
  for (const phase of phases) {
    for (const lesson of phase.lessons) {
      const relPath = lessonPath(lesson.url);
      if (!relPath) continue;
      const docPath = path.join(REPO_ROOT, relPath, 'docs', 'en.md');
      if (!fs.existsSync(docPath)) continue;
      const docSeoResult = lessonDocumentSeo(fs.readFileSync(docPath, 'utf8'), lesson.name);
      const { sourceWordCount, descriptionSourceLength, ...docSeo } = docSeoResult;
      if (sourceWordCount >= 180 && wordCount(docSeo.excerpt) < 180) {
        throw new Error(`SEO lesson ${relPath} has enough prose but an excerpt shorter than 180 words`);
      }
      if (descriptionSourceLength >= 120 && docSeo.description.length < 120) {
        throw new Error(`SEO lesson ${relPath} has enough prose but a description shorter than 120 characters`);
      }
      courseEntries.push({
        path: relPath,
        ...docSeo,
        context: {
          kind: 'course',
          phaseId: phase.id,
          phaseName: phase.name,
          type: lesson.type || '',
          languages: lesson.lang || '',
        },
        previous: null,
        next: null,
        learningPathIds: (learningPathIdsByLesson.get(relPath) || []).slice().sort(),
        fromTrackIds: (fromTrackIdsByLesson.get(relPath) || []).slice().sort(),
        sourceUrl: githubSourceUrl(relPath),
        canonicalUrl: canonicalLessonUrl(relPath),
      });
    }
  }
  for (let index = 0; index < courseEntries.length; index++) {
    courseEntries[index].previous = lessonLink(courseEntries[index - 1]);
    courseEntries[index].next = lessonLink(courseEntries[index + 1]);
  }

  const programsById = new Map((certifications.programs || []).map(program => [program.id, program]));
  const certificationEntries = [];
  const certificationEntryByPath = new Map();
  for (const lesson of Object.values(certifications.lessonsByPath || {}).sort((a, b) => a.path.localeCompare(b.path))) {
    const program = programsById.get(lesson.programId) || {};
    const docSeoResult = lessonDocumentSeo(lesson.markdown, lesson.name);
    const { sourceWordCount, descriptionSourceLength, ...docSeo } = docSeoResult;
    if (sourceWordCount >= 180 && wordCount(docSeo.excerpt) < 180) {
      throw new Error(`SEO lesson ${lesson.path} has enough prose but an excerpt shorter than 180 words`);
    }
    if (descriptionSourceLength >= 120 && docSeo.description.length < 120) {
      throw new Error(`SEO lesson ${lesson.path} has enough prose but a description shorter than 120 characters`);
    }
    const entry = {
      path: lesson.path,
      ...docSeo,
      context: {
        kind: 'certification',
        programId: program.id || '',
        programName: program.name || '',
        disclaimer: program.disclaimer || '',
        trackIds: Array.isArray(lesson.trackIds) ? lesson.trackIds.slice() : [],
        type: lesson.type || '',
        languages: lesson.languages || '',
      },
      previous: null,
      next: null,
      navigationByTrack: {},
      learningPathIds: [],
      fromTrackIds: [],
      sourceUrl: githubSourceUrl(lesson.path),
      canonicalUrl: canonicalLessonUrl(lesson.path),
    };
    certificationEntries.push(entry);
    certificationEntryByPath.set(entry.path, entry);
  }
  const certificationRouteAssigned = new Set();
  for (const program of programsById.values()) {
    const route = (Array.isArray(program.sharedLessons) ? program.sharedLessons : [])
      .map(lessonPath => certificationEntryByPath.get(lessonPath))
      .filter(entry => entry && entry.context.programId === program.id);
    for (let index = 0; index < route.length; index++) {
      const entry = route[index];
      entry.previous = lessonLink(route[index - 1]);
      entry.next = lessonLink(route[index + 1]);
      certificationRouteAssigned.add(entry.path);
    }
  }
  for (const track of certifications.tracks || []) {
    const route = (track.lessons || [])
      .map(ref => certificationEntryByPath.get(ref && ref.path))
      .filter(Boolean);
    for (let index = 0; index < route.length; index++) {
      const entry = route[index];
      const navigation = {
        previous: lessonLink(route[index - 1]),
        next: lessonLink(route[index + 1]),
      };
      entry.navigationByTrack[track.id] = navigation;
      if (!certificationRouteAssigned.has(entry.path)) {
        entry.previous = navigation.previous;
        entry.next = navigation.next;
        certificationRouteAssigned.add(entry.path);
      }
    }
  }

  for (const entry of certificationEntries) {
    const expectedTrackIds = [...new Set(entry.context.trackIds)].sort();
    const emittedTrackIds = Object.keys(entry.navigationByTrack).sort();
    if (JSON.stringify(expectedTrackIds) !== JSON.stringify(emittedTrackIds)) {
      throw new Error(`Certification navigation coverage mismatch for ${entry.path}`);
    }
  }

  const allEntries = courseEntries.concat(certificationEntries)
    .sort((a, b) => a.path.localeCompare(b.path));
  disambiguateDuplicateSeoTitles(allEntries);
  const lessons = Object.fromEntries(allEntries.map(entry => [entry.path, entry]));
  const certificationTrackIds = (certifications.tracks || [])
    .map(track => track && track.id)
    .filter(Boolean)
    .sort();
  const lessonManifest = { version: SEO_MANIFEST_VERSION, certificationTrackIds, lessons };

  const lessonByPath = new Map(allEntries.map(entry => [entry.path, entry]));
  const tracks = {};
  for (const track of certifications.tracks || []) {
    const title = normalizeWhitespace(track.credential || track.title || track.shortName || track.id);
    const audience = normalizeWhitespace(track.audience || '');
    const trackProse = [
      track.summary,
      audience,
      ...(track.recommendedExperience || []),
      ...(track.domains || []).flatMap(domain => [domain.name, ...(domain.objectives || [])]),
    ].filter(Boolean);
    const { description } = descriptionFromParts(title, [track.summary, audience]);
    const excerpt = truncateWords(trackProse.join(' '), 220);
    const trackLessons = (track.lessons || []).map(ref => {
      const lesson = lessonByPath.get(ref && ref.path);
      return lesson ? lessonLink(lesson) : null;
    }).filter(Boolean);
    tracks[track.id] = {
      id: track.id,
      title,
      seoTitle: seoTitleFor(title),
      description,
      excerpt,
      canonicalUrl: canonicalCertificationUrl(track.id),
      sourceUrl: githubSourceUrl(track.sourcePath, 'blob'),
      lessons: trackLessons,
      domains: (track.domains || []).map(domain => ({
        id: domain.id,
        name: normalizeWhitespace(domain.name || domain.title || domain.id),
        weight: domain.weight == null ? null : domain.weight,
        objectives: (domain.objectives || []).map(normalizeWhitespace),
      })),
      assessments: (track.assessments || []).map(meta => {
        const assessment = (certifications.assessmentsById || {})[meta.id] || meta;
        return {
          id: meta.id,
          kind: meta.kind || assessment.kind || 'practice',
          title: normalizeWhitespace(meta.title || assessment.title || 'Practice assessment'),
          summary: normalizeWhitespace(assessment.summary || assessment.description || ''),
          questionCount: meta.questionCount || 0,
          timeLimitMinutes: meta.timeLimitMinutes || 0,
        };
      }),
      studyPlans: (Array.isArray(track.studyPlans) ? track.studyPlans : []).map(plan => ({
        id: plan.id,
        label: normalizeWhitespace(plan.label || plan.title || plan.name || plan.id || 'Study plan'),
        durationDays: plan.durationDays || 0,
        hoursPerWeek: plan.hoursPerWeek || 0,
        milestones: (plan.milestones || plan.steps || []).filter(step => typeof step === 'string').map(normalizeWhitespace),
      })),
    };
  }
  const certificationManifest = { version: SEO_MANIFEST_VERSION, tracks };

  const readableDocs = collectMarkdownFiles(path.join(REPO_ROOT, 'phases'), [])
    .concat(certificationProgramDirs().flatMap(dir => collectMarkdownFiles(path.join(dir, 'lessons'), [])))
    .filter(file => file.endsWith(`${path.sep}docs${path.sep}en.md`))
    .map(file => path.relative(REPO_ROOT, path.dirname(path.dirname(file))).split(path.sep).join('/'))
    .sort();
  const emittedPaths = Object.keys(lessons).sort();
  if (JSON.stringify(readableDocs) !== JSON.stringify(emittedPaths)) {
    const emitted = new Set(emittedPaths);
    const readable = new Set(readableDocs);
    const missing = readableDocs.filter(value => !emitted.has(value));
    const extra = emittedPaths.filter(value => !readable.has(value));
    throw new Error(`SEO lesson coverage mismatch. Missing: ${missing.join(', ') || 'none'}. Extra: ${extra.join(', ') || 'none'}.`);
  }
  const canonicals = new Set();
  const seoTitles = new Set();
  for (const entry of Object.values(lessons)) {
    for (const field of ['path', 'title', 'seoTitle', 'description', 'excerpt', 'sourceUrl', 'canonicalUrl']) {
    if (!entry[field]) throw new Error(`SEO lesson ${entry.path || '(unknown)'} is missing ${field}`);
    }
    if (entry.seoTitle.length > 60) throw new Error(`SEO lesson ${entry.path} title exceeds 60 characters`);
    if (seoTitles.has(entry.seoTitle)) throw new Error(`Duplicate SEO lesson title: ${entry.seoTitle}`);
    seoTitles.add(entry.seoTitle);
    if (entry.description.length > 160) throw new Error(`SEO lesson ${entry.path} description exceeds 160 characters`);
    if (wordCount(entry.excerpt) > 220) throw new Error(`SEO lesson ${entry.path} excerpt exceeds 220 words`);
    if (canonicals.has(entry.canonicalUrl)) throw new Error(`Duplicate lesson canonical URL: ${entry.canonicalUrl}`);
    canonicals.add(entry.canonicalUrl);
  }
  const trackEntries = Object.values(tracks);
  const configuredTrackIds = (certifications.tracks || []).map(track => track.id);
  if (configuredTrackIds.length === 0) throw new Error('Expected at least one certification SEO track');
  if (new Set(configuredTrackIds).size !== configuredTrackIds.length) {
    throw new Error('Certification SEO track ids must be unique');
  }
  if (trackEntries.length !== configuredTrackIds.length) {
    throw new Error(`Expected ${configuredTrackIds.length} certification SEO tracks, found ${trackEntries.length}`);
  }
  for (const field of ['title', 'description', 'excerpt', 'canonicalUrl']) {
    if (new Set(trackEntries.map(entry => entry[field])).size !== trackEntries.length) {
      throw new Error(`Certification SEO tracks need unique ${field} values`);
    }
  }
  for (const entry of trackEntries) {
    if (entry.seoTitle.length > 60) throw new Error(`Certification SEO track ${entry.id} title exceeds 60 characters`);
    if (entry.description.length > 160) throw new Error(`Certification SEO track ${entry.id} description exceeds 160 characters`);
    if (wordCount(entry.excerpt) > 220) throw new Error(`Certification SEO track ${entry.id} excerpt exceeds 220 words`);
  }

  return { lessonManifest, certificationManifest };
}

function htmlEscape(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderCatalogDiscovery(phases, lessonManifest) {
  const rows = [];
  for (const phase of phases) {
    let grouped = false;
    phase.lessons.forEach((lesson, index) => {
      const relPath = lessonPath(lesson.url);
      const seo = relPath && lessonManifest.lessons[relPath];
      if (!seo) return;
      if (!grouped) {
        grouped = true;
        rows.push(
          `            <tr class="catalog-group-row" data-generated-discovery="phase">` +
          `<th colspan="6" scope="rowgroup"><a href="${htmlEscape(phaseHubPath(relPath))}">` +
          `${htmlEscape(phaseLabel(phase.id, phase.name))}</a></th></tr>`
        );
      }
      rows.push(
        `            <tr data-generated-discovery="lesson">` +
        `<td></td>` +
        `<td>${htmlEscape(lessonNumber(phase.id, lesson.url, index + 1).label)}</td>` +
        `<td><a href="${htmlEscape(lessonHref(relPath))}">${htmlEscape(seo.title)}</a></td>` +
        `<td>${htmlEscape(lesson.type || '')}</td>` +
        `<td>${htmlEscape(lesson.lang || '')}</td>` +
        `<td>${htmlEscape(lesson.status || '')}</td></tr>`
      );
    });
  }
  return rows.join('\n');
}

function renderCertificationTrackDiscovery(track, certificationManifest, hasSharedRoute) {
  const seo = certificationManifest.tracks[track.id];
  if (!seo) return '';
  const trackQuery = hasSharedRoute ? '&track=' + encodeURIComponent(track.id) : '';
  const links = seo.lessons.map(lesson =>
    `                <li><a href="${htmlEscape(lessonHref(lesson.path) + trackQuery)}">${htmlEscape(lesson.title)}</a></li>`
  ).join('\n');
  return `            <article class="cert-track-card" data-generated-discovery="certification">\n` +
    `              <h3><a href="${htmlEscape(certificationHref(track.id))}">${htmlEscape(seo.title)}</a></h3>\n` +
    `              <p>${htmlEscape(seo.description)}</p>\n` +
    `              <ul aria-label="${htmlEscape(seo.title)} lessons">\n${links}\n              </ul>\n` +
    `            </article>`;
}

function renderCertificationProgramLinks(program) {
  const label = program.shortName || program.name;
  const links = [];
  if (program.learnerGuidePath) {
    const action = program.status === 'planned' ? 'Read the onboarding guide' : 'Study with a GitHub tutor';
    const accessLabel = `${action} for ${label} (opens in a new tab)`;
    links.push(`<a class="cert-action secondary" href="${htmlEscape(GITHUB_BLOB_BASE + program.learnerGuidePath)}" target="_blank" rel="noopener" aria-label="${htmlEscape(accessLabel)}">${action}</a>`);
  }
  if (program.tutorSkillPath) {
    links.push(`<a class="cert-action secondary" href="${htmlEscape(GITHUB_BLOB_BASE + program.tutorSkillPath)}" target="_blank" rel="noopener" aria-label="${htmlEscape(`Read the tutor skill for ${label} on GitHub (opens in a new tab)`)}">Read the tutor skill</a>`);
  }
  return links.length ? `          <div class="cert-track-hero-actions cert-program-actions">${links.join('')}</div>\n` : '';
}

function renderCertificationDiscovery(certifications, certificationManifest) {
  return (certifications.programs || []).map(program => {
    const sharedLessons = Array.isArray(program.sharedLessons) ? program.sharedLessons : [];
    const cards = (certifications.tracks || [])
      .filter(track => track.programId === program.id)
      .map(track => renderCertificationTrackDiscovery(track, certificationManifest, sharedLessons.length > 0))
      .filter(Boolean)
      .join('\n');
    if (!cards && program.status !== 'planned') return '';
    const headingId = `certProgram-${program.id}`;
    const sourceLinks = (program.status === 'planned' || Array.isArray(program.sharedLessons)) && Array.isArray(program.officialLinks)
      ? program.officialLinks.filter(link => link && link.url).map(link =>
        `<a href="${htmlEscape(link.url)}" target="_blank" rel="noopener">${htmlEscape(link.label || 'Official source')} ↗</a>`
      ).join('')
      : '';
    const sources = program.accessNotice && sourceLinks
      ? `          <aside class="cert-access-notice" aria-label="${htmlEscape((program.shortName || program.name || 'Certification') + ' official exam access')}"><div><strong>${htmlEscape(program.accessNoticeTitle || 'Official exam access')}</strong><p>${htmlEscape(program.accessNotice)}</p></div><div class="cert-source-links" aria-label="Official certification sources">${sourceLinks}</div></aside>\n`
      : '';
    const foundationPaths = program.sharedLessons || (program.status === 'planned' ? program.plannedLessons : null);
    const foundations = Array.isArray(foundationPaths)
      ? foundationPaths.map(lessonPath => (certifications.lessonsByPath || {})[lessonPath])
        .filter(lesson => lesson && lesson.programId === program.id)
        .map(lesson => `<li><a href="${htmlEscape(lessonHref(lesson.path))}">${htmlEscape(lesson.name)}</a></li>`).join('')
      : '';
    return `        <section class="cert-container cert-section cert-program-section" data-generated-discovery="certification-program" aria-labelledby="${htmlEscape(headingId)}">\n` +
      `          <div class="cert-section-heading"><div><div class="cert-eyebrow">${htmlEscape(program.provider || 'Certification program')}</div><h2 id="${htmlEscape(headingId)}">${htmlEscape(program.name || program.id)}</h2></div><p>${htmlEscape(program.summary || '')}</p></div>\n` +
      sources +
      renderCertificationProgramLinks(program) +
      (foundations ? `          <h3>Shared foundations</h3><ol>${foundations}</ol>\n` : '') +
      (cards ? `          <div class="cert-track-grid">\n${cards}\n          </div>\n` : '') +
      `        </section>`;
  }).filter(Boolean).join('\n');
}

function certificationStats(certifications) {
  const assessments = Object.values(certifications.assessmentsById || {});
  return {
    programs: (certifications.programs || []).length,
    tracks: (certifications.tracks || []).length,
    lessons: Object.keys(certifications.lessonsByPath || {}).length,
    questions: assessments.reduce((sum, assessment) => sum + (Array.isArray(assessment.questions) ? assessment.questions.length : 0), 0),
  };
}

function syncCertificationStats(certifications) {
  const stats = certificationStats(certifications);
  const indexPath = path.join(__dirname, 'index.html');
  const before = fs.readFileSync(indexPath, 'utf8');
  const after = before.replace(
    /(<strong data-cert-stat="(programs|tracks|lessons|questions)">)\d+(<\/strong>)/g,
    (match, open, name, close) => `${open}${stats[name]}${close}`
  );
  if (after !== before) {
    fs.writeFileSync(indexPath, after, 'utf8');
    console.log('   synced certification counts in index.html');
  }
  return stats;
}

function replaceGeneratedDiscovery(filePath, startMarker, endMarker, content) {
  const source = fs.readFileSync(filePath, 'utf8');
  const pattern = new RegExp(`${escapeRegExp(startMarker)}[\\s\\S]*?${escapeRegExp(endMarker)}`);
  if (!pattern.test(source)) throw new Error(`${path.basename(filePath)} is missing generated discovery markers`);
  const updated = source.replace(pattern, `${startMarker}\n${content}\n          ${endMarker}`);
  fs.writeFileSync(filePath, updated, 'utf8');
}

function markdownHeadingSlug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9 _-]/g, '').trim().replace(/ /g, '-');
}

function sanitizeSponsorTag(tag) {
  const match = tag.match(/^<(\/?)([a-z]+)\b([^>]*)>$/i);
  if (!match) return null;
  const name = match[2].toLowerCase();
  const allowed = SPONSOR_TAG_ATTRIBUTES[name];
  if (!allowed) return null;
  if (match[1]) return name === 'source' || name === 'img' ? '' : `</${name}>`;
  const attributes = [];
  for (const [, rawKey, value] of match[3].matchAll(/([a-z-]+)="([^"]*)"/gi)) {
    const key = rawKey.toLowerCase();
    if (!allowed.includes(key)) continue;
    if (['href', 'src', 'srcset'].includes(key) && !/^https:\/\/[^\s"'<>]+$/.test(value)) return null;
    if (key === 'media' && !/^\(prefers-color-scheme: (?:dark|light)\)$/.test(value)) return null;
    if ((key === 'width' || key === 'height') && !/^\d{1,4}$/.test(value)) return null;
    attributes.push(`${key}="${htmlEscape(value)}"`);
  }
  if (name === 'a') attributes.push('target="_blank"', 'rel="noopener"');
  return `<${name}${attributes.map(attribute => ` ${attribute}`).join('')}>`;
}

function sponsorLinkTarget(href) {
  if (/^#[\w-]+$/.test(href)) return { href, external: false };
  if (/^mailto:[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(href)) return { href, external: false };
  if (/^https:\/\/[^\s"'<>]+$/.test(href)) return { href, external: true };
  if (/^[\w.-]+(?:\/[\w.-]+)*(?:#[\w-]+)?$/.test(href) && !href.includes('..')) {
    return { href: GITHUB_BLOB_BASE + href, external: true };
  }
  return null;
}

function renderSponsorInline(text) {
  const kept = [];
  const keep = html => `\u0000${kept.push(html) - 1}\u0000`;
  const openTags = {};
  const staged = String(text)
    .replace(/`([^`]+)`/g, (match, code) => keep(`<code>${htmlEscape(code)}</code>`))
    .replace(/<\/?[a-z][^>]*>/gi, tag => {
      const safe = sanitizeSponsorTag(tag);
      if (safe === null) return tag;
      const closing = safe.match(/^<\/([a-z]+)>$/);
      const opening = safe.match(/^<(a|picture)\b/);
      if (closing) {
        if (!openTags[closing[1]]) return tag;
        openTags[closing[1]]--;
      } else if (opening) {
        openTags[opening[1]] = (openTags[opening[1]] || 0) + 1;
      }
      return keep(safe);
    });
  return htmlEscape(staged)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
      const target = sponsorLinkTarget(href.replace(/&amp;/g, '&'));
      if (!target) return label;
      const opener = target.external ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${htmlEscape(target.href)}"${opener}>${label}</a>`;
    })
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (match, index) => kept[Number(index)]);
}

function splitMarkdownTableRow(row) {
  return row.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
}

function renderSponsorTable(rows) {
  if (rows.length < 2 || !/^\|?\s*:?-{3,}/.test(rows[1])) {
    return rows.map(row => `<p>${renderSponsorInline(row)}</p>`).join('\n');
  }
  const alignment = splitMarkdownTableRow(rows[1]).map(cell => {
    if (!cell.endsWith(':')) return '';
    return cell.startsWith(':') ? 'center' : 'right';
  });
  const cell = (tag, value, index) => {
    const align = alignment[index] ? ` class="align-${alignment[index]}"` : '';
    return `<${tag}${align}>${renderSponsorInline(value)}</${tag}>`;
  };
  const head = splitMarkdownTableRow(rows[0]).map((value, index) => cell('th', value, index)).join('');
  const body = rows.slice(2).map(row =>
    `<tr>${splitMarkdownTableRow(row).map((value, index) => cell('td', value, index)).join('')}</tr>`
  ).join('');
  return `<div class="sponsor-table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderSponsorsMarkdown(markdown) {
  const html = [];
  let paragraph = [];
  let list = null;
  let table = [];
  const flushParagraph = () => {
    if (paragraph.length) html.push(`<p>${renderSponsorInline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) html.push(`<${list.tag}>${list.items.map(item => `<li>${renderSponsorInline(item)}</li>`).join('')}</${list.tag}>`);
    list = null;
  };
  const flushTable = () => {
    if (table.length) html.push(renderSponsorTable(table));
    table = [];
  };
  for (const line of String(markdown).replace(/\r\n?/g, '\n').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      flushTable();
      continue;
    }
    if (/^\|.*\|$/.test(trimmed)) {
      flushParagraph();
      flushList();
      table.push(trimmed);
      continue;
    }
    flushTable();
    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      html.push(`<h${level} id="${markdownHeadingSlug(heading[2])}">${renderSponsorInline(heading[2])}</h${level}>`);
      continue;
    }
    const item = line.match(/^(?:[-*]|(\d+)\.)\s+(.+)$/);
    if (item) {
      flushParagraph();
      const tag = item[1] ? 'ol' : 'ul';
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      list.items.push(item[2]);
      continue;
    }
    if (list && /^\s+\S/.test(line)) {
      list.items[list.items.length - 1] += ` ${trimmed}`;
      continue;
    }
    flushList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  flushList();
  flushTable();
  return html.join('\n');
}

function writeSponsorsPage() {
  const html = renderSponsorsMarkdown(fs.readFileSync(SPONSORS_SOURCE_PATH, 'utf8'));
  replaceGeneratedDiscovery(path.join(__dirname, 'sponsors.html'), SPONSORS_PAGE_START, SPONSORS_PAGE_END, html);
  console.log('   rendered sponsors.html from SPONSORS.md');
}

function readTranslationCoverage(file = TRANSLATION_COVERAGE_PATH) {
  if (!fs.existsSync(file)) return {};
  try {
    const coverage = readJson(file);
    return coverage && coverage.languages && typeof coverage.languages === 'object' ? coverage.languages : {};
  } catch (error) {
    console.warn(`⚠️  translation coverage ignored: ${error.message}`);
    return {};
  }
}

function annotateDates(lessonManifest, dates = lessonDates()) {
  for (const entry of Object.values(lessonManifest.lessons)) {
    if (dates.has(entry.path)) entry.dateModified = dates.get(entry.path);
  }
  return lessonManifest;
}

function annotateTranslations(lessonManifest, coverage = readTranslationCoverage()) {
  const available = TRANSLATION_LANGUAGES.map(lang => [lang, new Set(Array.isArray(coverage[lang]) ? coverage[lang] : [])]);
  for (const entry of Object.values(lessonManifest.lessons)) {
    if (!entry.context || entry.context.kind !== 'course') continue;
    entry.translations = available.filter(([, paths]) => paths.has(entry.path)).map(([lang]) => lang);
  }
  return lessonManifest;
}

function writeSeoArtifacts(phases, certifications, learningPaths) {
  const manifests = buildSeoManifests(phases, certifications, learningPaths);
  annotateTranslations(manifests.lessonManifest);
  annotateDates(manifests.lessonManifest);
  fs.writeFileSync(LESSON_SEO_OUTPUT_PATH, JSON.stringify(manifests.lessonManifest, null, 2) + '\n', 'utf8');
  fs.writeFileSync(CERTIFICATION_SEO_OUTPUT_PATH, JSON.stringify(manifests.certificationManifest, null, 2) + '\n', 'utf8');
  replaceGeneratedDiscovery(
    path.join(__dirname, 'catalog.html'),
    CATALOG_DISCOVERY_START,
    CATALOG_DISCOVERY_END,
    renderCatalogDiscovery(phases, manifests.lessonManifest)
  );
  replaceGeneratedDiscovery(
    path.join(__dirname, 'certifications.html'),
    CERTIFICATION_DISCOVERY_START,
    CERTIFICATION_DISCOVERY_END,
    renderCertificationDiscovery(certifications, manifests.certificationManifest)
  );
  console.log(`   wrote lesson-seo.json (${Object.keys(manifests.lessonManifest.lessons).length} lessons)`);
  console.log(`   wrote certification-seo.json (${Object.keys(manifests.certificationManifest.tracks).length} tracks)`);
  console.log('   refreshed no-JavaScript catalog discovery links');
  return manifests;
}

// ─── Certification programs, tracks, lessons, and assessments ─────────
// Certifications are a curated overlay, not another curriculum phase. They
// deliberately live in their own generated data file so PHASES, README counts,
// the core catalog, and roadmap behavior cannot change when a track is added.
function readJson(filePath, label) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    throw new Error(`Could not read ${label || path.relative(REPO_ROOT, filePath)}: ${err.message}`);
  }
}

function safeRepoPath(relPath, baseDir) {
  if (!relPath || typeof relPath !== 'string') return null;
  const candidate = path.resolve(baseDir || REPO_ROOT, relPath);
  const rootWithSep = REPO_ROOT.endsWith(path.sep) ? REPO_ROOT : REPO_ROOT + path.sep;
  if (candidate !== REPO_ROOT && !candidate.startsWith(rootWithSep)) return null;
  return candidate;
}

function certificationDocMeta(markdown, fallbackName) {
  const result = {
    name: fallbackName || '',
    summary: '',
    keywords: '',
    type: 'Learn',
    languages: '',
    prerequisites: '',
    time: '',
  };
  const headings = [];
  for (const raw of String(markdown || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('# ') && !result.name) result.name = line.slice(2).trim();
    if (line.startsWith('# ')) result.name = line.slice(2).trim();
    if (!result.summary && line.startsWith('> ')) result.summary = line.slice(2).trim();
    if (line.startsWith('### ')) headings.push(line.slice(4).trim());
    const field = line.match(/^\*\*(Type|Languages|Prerequisites|Time):\*\*\s*(.+)$/i);
    if (field) {
      const key = field[1].toLowerCase();
      if (key === 'type') result.type = field[2].trim();
      else result[key] = field[2].trim();
    }
  }
  result.keywords = headings.filter(Boolean).join(' · ');
  if (result.summary.length > 180) result.summary = result.summary.slice(0, 177) + '…';
  return result;
}

function normalizeLessonRef(ref) {
  if (typeof ref === 'string') return { path: ref };
  if (!ref || typeof ref !== 'object') return null;
  return { ...ref };
}

function quizContentVersion(quiz) {
  if (!quiz) return null;
  return crypto.createHash('sha256').update(JSON.stringify(quiz)).digest('hex');
}

function trackDeclarationValue(declaration) {
  if (typeof declaration === 'string') return declaration;
  if (!declaration || typeof declaration !== 'object') return '';
  return declaration.id || declaration.slug || declaration.path || declaration.file || '';
}

function trackDeclarationIndex(program, track, file) {
  if (!Array.isArray(program.tracks)) return -1;
  return program.tracks.findIndex(declaration => {
    const value = trackDeclarationValue(declaration);
    if (!value) return false;
    const declaredFile = path.basename(value);
    const declaredSlug = path.basename(value, path.extname(value));
    return value === track.id ||
      value === track.slug ||
      declaredFile === file ||
      declaredSlug === track.slug;
  });
}

function assertCertificationTrackOrder(program, tracks) {
  const declaredTrackIds = Array.isArray(program.tracks) ? program.tracks : [];
  const emittedTrackIds = tracks.map(track => track.id);
  const matches = declaredTrackIds.length === emittedTrackIds.length &&
    declaredTrackIds.every((id, index) => id === emittedTrackIds[index]);
  if (!matches) {
    throw new Error(
      'Certification track order mismatch: program.json declares ' +
      JSON.stringify(declaredTrackIds) + ' but track manifests emit ' +
      JSON.stringify(emittedTrackIds)
    );
  }
}

function resolveAssessmentFile(programDir, assessmentPath) {
  if (!assessmentPath) return null;
  const fromRoot = safeRepoPath(assessmentPath, REPO_ROOT);
  if (fromRoot && fs.existsSync(fromRoot)) return fromRoot;
  const fromProgram = safeRepoPath(assessmentPath, programDir);
  if (fromProgram && fs.existsSync(fromProgram)) return fromProgram;
  return fromRoot || fromProgram;
}

function certificationLessonFiles(lessonDir, lessonRelPath, folderName) {
  const folderPath = path.join(lessonDir, folderName);
  if (!fs.existsSync(folderPath)) return [];

  const files = [];
  function collectFiles(currentDir, relativeDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const relativePath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory() && folderName === 'outputs') {
        collectFiles(fullPath, relativePath);
      } else if (entry.isFile()) {
        files.push({ fullPath, relativePath });
      }
    }
  }
  collectFiles(folderPath, '');

  return files.map(file => {
    const { fullPath, relativePath } = file;
    let description = '';
    if (folderName === 'outputs' && relativePath.endsWith('.md')) {
      try {
        const content = fs.readFileSync(fullPath, 'utf8');
        const meta = parseFrontmatter(content) || {};
        description = String(meta.description || '').trim();
        if (!description) {
          description = content.split(/\r?\n/)
            .map(line => line.trim())
            .find(line => line && !line.startsWith('#') && line !== '---') || '';
        }
      } catch (_) {}
    }
    return {
      name: relativePath,
      path: `${lessonRelPath}/${folderName}/${relativePath}`,
      size: fs.statSync(fullPath).size,
      description,
    };
  });
}

function certificationProgramDirs() {
  if (!fs.existsSync(CERTIFICATIONS_PATH)) return [];
  return fs.readdirSync(CERTIFICATIONS_PATH, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => path.join(CERTIFICATIONS_PATH, entry.name))
    .filter(dir => fs.existsSync(path.join(dir, 'program.json')))
    .sort();
}

function repoRelativePath(filePath) {
  return path.relative(REPO_ROOT, filePath).split(path.sep).join('/');
}

function existingRepoFile(relPath) {
  return fs.existsSync(path.join(REPO_ROOT, relPath)) ? relPath : '';
}

function parseCertifications() {
  const merged = { programs: [], tracks: [], lessonsByPath: {}, assessmentsById: {} };
  for (const programDir of certificationProgramDirs()) {
    const parsed = parseCertificationProgram(programDir);
    if (merged.programs.some(program => program.id === parsed.program.id)) {
      throw new Error(`Duplicate certification program id: ${parsed.program.id}`);
    }
    for (const track of parsed.tracks) {
      if (merged.tracks.some(existing => existing.id === track.id)) {
        throw new Error(`Duplicate certification track id across programs: ${track.id}`);
      }
    }
    for (const id of Object.keys(parsed.assessmentsById)) {
      if (merged.assessmentsById[id]) throw new Error(`Duplicate certification assessment id across programs: ${id}`);
    }
    merged.programs.push(parsed.program);
    merged.tracks.push(...parsed.tracks);
    Object.assign(merged.lessonsByPath, parsed.lessonsByPath);
    Object.assign(merged.assessmentsById, parsed.assessmentsById);
  }
  return merged;
}

function parseCertificationProgram(programDir) {
  const program = readJson(path.join(programDir, 'program.json'), 'certification program');
  const programSlug = program.slug || program.id || path.basename(programDir);
  const programKey = path.basename(programDir);
  program.directory = repoRelativePath(programDir);
  program.learnerGuidePath = existingRepoFile(`${program.directory}/GETTING_STARTED.md`);
  program.tutorSkillPath = existingRepoFile(`skills/${programKey}-certification/SKILL.md`);
  const tracksDir = path.join(programDir, 'tracks');
  const trackFiles = fs.existsSync(tracksDir)
    ? fs.readdirSync(tracksDir).filter(file => file.endsWith('.json')).sort()
    : [];
  const trackEntries = trackFiles.map(file => {
    const track = readJson(path.join(tracksDir, file), `certification track ${file}`);
    track.id = track.id || `${programSlug}-${track.slug || path.basename(file, '.json')}`;
    track.slug = track.slug || path.basename(file, '.json');
    track.programId = program.id;
    track.sourcePath = repoRelativePath(path.join(tracksDir, file));
    track.lessons = Array.isArray(track.lessons)
      ? track.lessons.map(normalizeLessonRef).filter(Boolean)
      : [];
    track.assessments = Array.isArray(track.assessments) ? track.assessments : [];
    return { file, track };
  });
  trackEntries.sort((a, b) => {
    const aIndex = trackDeclarationIndex(program, a.track, a.file);
    const bIndex = trackDeclarationIndex(program, b.track, b.file);
    if (aIndex !== -1 || bIndex !== -1) {
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      if (aIndex !== bIndex) return aIndex - bIndex;
    }
    return a.file.localeCompare(b.file);
  });
  const tracks = trackEntries.map(entry => entry.track);
  assertCertificationTrackOrder(program, tracks);

  const lessonsByPath = {};
  const lessonsDir = path.join(programDir, 'lessons');
  if (fs.existsSync(lessonsDir)) {
    for (const entry of fs.readdirSync(lessonsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const relPath = path.relative(REPO_ROOT, path.join(lessonsDir, entry.name)).split(path.sep).join('/');
      const docPath = path.join(lessonsDir, entry.name, 'docs', 'en.md');
      if (!fs.existsSync(docPath)) continue;
      const markdown = fs.readFileSync(docPath, 'utf8');
      const quizPath = path.join(lessonsDir, entry.name, 'quiz.json');
      const quiz = fs.existsSync(quizPath) ? readJson(quizPath, `${relPath}/quiz.json`) : null;
      const meta = certificationDocMeta(markdown, entry.name.replace(/^\d+-/, '').replace(/-/g, ' '));
      const lessonDir = path.join(lessonsDir, entry.name);
      lessonsByPath[relPath] = {
        path: relPath,
        slug: entry.name,
        programId: program.id,
        name: meta.name,
        summary: meta.summary,
        keywords: meta.keywords,
        type: meta.type,
        languages: meta.languages,
        prerequisites: meta.prerequisites,
        time: meta.time,
        markdown,
        quiz,
        quizVersion: quizContentVersion(quiz),
        files: {
          code: certificationLessonFiles(lessonDir, relPath, 'code'),
          outputs: certificationLessonFiles(lessonDir, relPath, 'outputs'),
        },
        trackIds: [],
        domainsByTrack: {},
        rolesByTrack: {},
      };
    }
  }

  for (const track of tracks) {
    for (const ref of track.lessons) {
      const lesson = lessonsByPath[ref.path];
      if (!lesson) continue;
      if (!lesson.trackIds.includes(track.id)) lesson.trackIds.push(track.id);
      lesson.domainsByTrack[track.id] = Array.isArray(ref.domains) ? ref.domains : [];
      lesson.rolesByTrack[track.id] = ref.role || '';
    }
  }

  const assessmentsById = {};
  for (const track of tracks) {
    track.assessments = track.assessments.map((meta, index) => {
      const normalized = typeof meta === 'string' ? { path: meta } : { ...(meta || {}) };
      const assessmentLabel = normalized.id || normalized.title || `assessment ${index + 1}`;
      if (!normalized.path) {
        throw new Error(`Certification assessment "${assessmentLabel}" in track "${track.id}" must declare a source path`);
      }
      const assessmentFile = resolveAssessmentFile(programDir, normalized.path);
      if (!assessmentFile || !fs.existsSync(assessmentFile)) {
        throw new Error(`Missing certification assessment source for "${assessmentLabel}" in track "${track.id}": ${normalized.path}`);
      }
      const data = readJson(assessmentFile, normalized.path);
      const id = normalized.id || data.id || `${track.id}-${normalized.kind || data.kind || `assessment-${index + 1}`}`;
      const merged = {
        ...data,
        ...normalized,
        id,
        programId: program.id,
        track: normalized.track || data.track || track.id,
        kind: normalized.kind || data.kind || 'practice',
        title: normalized.title || data.title || 'Practice assessment',
        timeLimitMinutes: Number(normalized.timeLimitMinutes || data.timeLimitMinutes || 0),
      };
      assessmentsById[id] = merged;
      return {
        id,
        path: normalized.path || '',
        kind: merged.kind,
        title: merged.title,
        timeLimitMinutes: merged.timeLimitMinutes,
        questionCount: Array.isArray(merged.questions) ? merged.questions.length : 0,
      };
    });
  }

  return { program, tracks, lessonsByPath, assessmentsById };
}

function certificationCatalog({ programs, tracks, lessonsByPath }) {
  const lessons = Object.entries(lessonsByPath).map(([path, lesson]) => {
    const { programId, name, summary, keywords, type, languages } = lesson;
    return [path, { path, programId, name, summary, keywords, type, languages }];
  });
  return { programs, tracks, lessonsByPath: Object.fromEntries(lessons) };
}

function writeCertificationData(certifications) {
  const output = `// Auto-generated by build.js from certifications/ — do not edit manually.\n` +
    `// Last built: ${new Date().toISOString()}\n\n` +
    `const CERTIFICATIONS = ${JSON.stringify(certifications, null, 2)};\n`;
  fs.writeFileSync(CERTIFICATION_OUTPUT_PATH, output, 'utf8');
  const catalog = certificationCatalog(certifications);
  fs.writeFileSync(path.join(__dirname, 'certification-catalog.js'), `const CERTIFICATIONS = ${JSON.stringify(catalog)};\n`);
  console.log(`   wrote certification-data.js (${certifications.tracks.length} tracks)`);
}

// ─── Parse glossary/terms.md ──────────────────────────────────────────
const GLOSSARY_CATEGORY_ORDER = [
  'Math & training',
  'Models & inference',
  'Data & representations',
  'Retrieval & generation',
  'Prompting & context',
  'Agents & tools',
  'Evaluation & safety',
  'AI-native development',
  'Infrastructure & serving',
  'Reliability & operations',
  'Security & governance',
  'Multimodal systems',
];

const GLOSSARY_CATEGORIES = new Set(GLOSSARY_CATEGORY_ORDER);

const GLOSSARY_FIELD_KEYS = new Map([
  ['Category', 'category'],
  ['What people say', 'says'],
  ['What it actually means', 'means'],
  ['Why it matters', 'whyItMatters'],
  ['In practice', 'example'],
  ['Common confusion', 'confusion'],
  ['Aliases', 'aliases'],
  ['Related terms', 'related'],
  ['Learn it', 'lessons'],
  ['Sources', 'sources'],
  ["Why it's called that", 'whyCalled'],
]);

function glossaryError(lineNumber, term, message) {
  const context = term ? ` (term "${term}")` : '';
  throw new Error(`glossary/terms.md:${lineNumber}${context}: ${message}`);
}

function glossarySlug(term) {
  return term
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function glossaryList(value) {
  return value.split(/[,;]/).map(item => item.trim()).filter(Boolean);
}

function glossaryLinks(value, fieldLabel, lineNumber, term) {
  const links = [];
  let cursor = 0;

  while (cursor < value.length) {
    while (cursor < value.length && /[\s,;]/.test(value[cursor])) cursor++;
    if (cursor >= value.length) break;

    if (value[cursor] === '[') {
      const closeLabel = value.indexOf(']', cursor + 1);
      if (closeLabel === -1 || value[closeLabel + 1] !== '(') {
        glossaryError(lineNumber, term, `${fieldLabel} contains a malformed Markdown link`);
      }
      const label = value.slice(cursor + 1, closeLabel).trim();
      let depth = 1;
      let closeUrl = closeLabel + 2;
      for (; closeUrl < value.length && depth > 0; closeUrl++) {
        if (value[closeUrl] === '\\') {
          closeUrl++;
          continue;
        }
        if (value[closeUrl] === '(') depth++;
        if (value[closeUrl] === ')') depth--;
      }
      if (depth !== 0) {
        glossaryError(lineNumber, term, `${fieldLabel} contains a malformed Markdown link`);
      }
      const url = value.slice(closeLabel + 2, closeUrl - 1).trim();
      if (!label || !url) {
        glossaryError(lineNumber, term, `${fieldLabel} links need both a label and a URL`);
      }
      links.push({ label, url });
      cursor = closeUrl;
    } else {
      const nextSeparator = value.slice(cursor).search(/[,;]/);
      const end = nextSeparator === -1 ? value.length : cursor + nextSeparator;
      const item = value.slice(cursor, end).trim();
      if (/[\[\]]/.test(item)) {
        glossaryError(lineNumber, term, `${fieldLabel} contains a malformed Markdown link`);
      }
      if (item) {
        const isUrl = /^(?:https?:\/\/|\/|\.\.?\/)/.test(item);
        links.push({ label: item, url: isUrl ? item : '' });
      }
      cursor = end;
    }

    while (cursor < value.length && /\s/.test(value[cursor])) cursor++;
    if (cursor < value.length && value[cursor] !== ',' && value[cursor] !== ';') {
      glossaryError(lineNumber, term, `${fieldLabel} items must be separated by a comma or semicolon`);
    }
  }

  return links;
}

function parseGlossary(content) {
  const terms = [];
  let currentTerm = null;
  const seenTerms = new Map();
  const seenSlugs = new Map();
  const lines = content.split(/\r?\n/);

  function finishEntry() {
    if (!currentTerm) return;
    if (!currentTerm.category) {
      glossaryError(currentTerm.headerLine, currentTerm.term, 'missing required field "Category"');
    }
    if (!currentTerm.means) {
      glossaryError(currentTerm.headerLine, currentTerm.term, 'missing required field "What it actually means"');
    }
    const { headerLine, fields, ...entry } = currentTerm;
    terms.push(entry);
    currentTerm = null;
  }

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (/^###\s*$/.test(line)) glossaryError(lineNumber, '', 'term heading cannot be empty');
    const termMatch = line.match(/^###\s+(.+?)\s*$/);
    if (termMatch) {
      finishEntry();
      const term = termMatch[1].trim();
      const normalizedTerm = term.toLocaleLowerCase('en-US');
      if (seenTerms.has(normalizedTerm)) {
        glossaryError(lineNumber, term, `duplicate term; first declared on line ${seenTerms.get(normalizedTerm)}`);
      }
      const slug = glossarySlug(term);
      if (!slug) glossaryError(lineNumber, term, 'term must contain at least one letter or number');
      if (seenSlugs.has(slug)) {
        const first = seenSlugs.get(slug);
        glossaryError(lineNumber, term, `duplicate slug "${slug}"; first used by "${first.term}" on line ${first.line}`);
      }
      seenTerms.set(normalizedTerm, lineNumber);
      seenSlugs.set(slug, { term, line: lineNumber });
      const firstCharacter = term.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]/i);
      currentTerm = {
        term,
        slug,
        letter: firstCharacter ? firstCharacter[0].toUpperCase() : '#',
        category: '',
        says: '',
        means: '',
        whyItMatters: '',
        example: '',
        confusion: '',
        aliases: [],
        related: [],
        lessons: [],
        sources: [],
        whyCalled: '',
        headerLine: lineNumber,
        fields: new Set(),
      };
      continue;
    }

    // Alphabet headings end the previous entry but are not glossary terms.
    if (/^#{1,2}\s+/.test(line)) {
      finishEntry();
      continue;
    }

    const fieldMatch = line.match(/^\s*-\s+\*\*([^*]+):\*\*\s*(.*?)\s*$/);
    if (!currentTerm) {
      if (fieldMatch) glossaryError(lineNumber, '', `field "${fieldMatch[1].trim()}" appears before a term heading`);
      continue;
    }

    if (fieldMatch) {
      const label = fieldMatch[1].trim();
      const value = fieldMatch[2].trim();
      const key = GLOSSARY_FIELD_KEYS.get(label);
      if (!key) glossaryError(lineNumber, currentTerm.term, `unknown field "${label}"`);
      if (currentTerm.fields.has(label)) glossaryError(lineNumber, currentTerm.term, `duplicate field "${label}"`);
      if (!value) glossaryError(lineNumber, currentTerm.term, `field "${label}" cannot be empty`);
      currentTerm.fields.add(label);

      if (key === 'category') {
        if (!GLOSSARY_CATEGORIES.has(value)) {
          glossaryError(lineNumber, currentTerm.term, `unknown category "${value}"`);
        }
        currentTerm.category = value;
      } else if (key === 'aliases' || key === 'related') {
        const items = glossaryList(value);
        if (!items.length) glossaryError(lineNumber, currentTerm.term, `field "${label}" needs at least one item`);
        currentTerm[key] = items;
      } else if (key === 'lessons' || key === 'sources') {
        const links = glossaryLinks(value, label, lineNumber, currentTerm.term);
        if (!links.length) glossaryError(lineNumber, currentTerm.term, `field "${label}" needs at least one item`);
        if (links.some(link => !link.url)) {
          glossaryError(lineNumber, currentTerm.term, `field "${label}" requires a URL for every item`);
        }
        currentTerm[key] = links;
      } else if (key === 'says') {
        currentTerm.says = value.replace(/^"/, '').replace(/"$/, '').trim();
      } else {
        currentTerm[key] = value;
      }
      continue;
    }

    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('<!--')) {
      glossaryError(lineNumber, currentTerm.term, 'expected a canonical bullet field or the next term heading');
    }
  }

  finishEntry();

  const lookupOwners = new Map();
  for (const entry of terms) {
    const key = glossaryLookupKey(entry.term);
    const existing = lookupOwners.get(key);
    if (existing) {
      const entryLine = seenTerms.get(entry.term.toLocaleLowerCase('en-US')) || 1;
      glossaryError(
        entryLine,
        entry.term,
        `normalized term collides with canonical term "${existing.label}" on term "${existing.entry.term}"`
      );
    }
    lookupOwners.set(key, { entry, label: entry.term, kind: 'term' });
  }
  for (const entry of terms) {
    const entryLine = seenTerms.get(entry.term.toLocaleLowerCase('en-US')) || 1;
    for (const alias of entry.aliases) {
      const key = glossaryLookupKey(alias);
      const existing = lookupOwners.get(key);
      if (existing) {
        const ownership = existing.entry === entry
          ? `duplicates its ${existing.kind} "${existing.label}"`
          : `collides with ${existing.kind} "${existing.label}" on term "${existing.entry.term}"`;
        glossaryError(entryLine, entry.term, `alias "${alias}" ${ownership}`);
      }
      lookupOwners.set(key, { entry, label: alias, kind: 'alias' });
    }
  }
  for (const entry of terms) {
    const entryLine = seenTerms.get(entry.term.toLocaleLowerCase('en-US')) || 1;
    for (const related of entry.related) {
      if (!lookupOwners.has(glossaryLookupKey(related))) {
        glossaryError(entryLine, entry.term, `related term "${related}" does not resolve to a glossary entry or alias`);
      }
    }
    for (const lesson of entry.lessons) {
      if (/^https?:\/\//i.test(lesson.url)) continue;
      const localPath = path.resolve(path.dirname(GLOSSARY_PATH), lesson.url.split(/[?#]/)[0]);
      const rootWithSep = REPO_ROOT.endsWith(path.sep) ? REPO_ROOT : REPO_ROOT + path.sep;
      if (!localPath.startsWith(rootWithSep) || !fs.existsSync(localPath)) {
        glossaryError(entryLine, entry.term, `Learn it target "${lesson.url}" does not exist in the repository`);
      }
      const stats = fs.statSync(localPath);
      if (stats.isDirectory() && !fs.existsSync(path.join(localPath, 'docs', 'en.md'))) {
        glossaryError(entryLine, entry.term, `Learn it target "${lesson.url}" is not a lesson with docs/en.md`);
      }
    }
  }

  return terms;
}

// ─── Discover outputs/ artifacts (skills / prompts / agents) ──────────
function parseFrontmatter(text) {
  if (!text.startsWith('---')) return null;
  const end = text.indexOf('\n---', 4);
  if (end === -1) return null;
  const block = text.slice(4, end);
  const result = {};
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (!line || line.startsWith('#') || !line.includes(':')) continue;
    const idx = line.indexOf(':');
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      const inner = value.slice(1, -1).trim();
      result[key] = inner
        ? inner.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean)
        : [];
    } else if ((value.startsWith('"') && value.endsWith('"')) ||
               (value.startsWith("'") && value.endsWith("'"))) {
      result[key] = value.slice(1, -1);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function assertRepositoryContainment(targetDir, repoRoot, label) {
  const resolvedRepoRoot = fs.realpathSync(repoRoot);
  const resolvedTarget = fs.realpathSync(targetDir);
  const rootPrefix = resolvedRepoRoot.endsWith(path.sep)
    ? resolvedRepoRoot
    : resolvedRepoRoot + path.sep;
  if (resolvedTarget !== resolvedRepoRoot && !resolvedTarget.startsWith(rootPrefix)) {
    throw new Error(`${label} escapes the repository: ${targetDir}`);
  }
  const targetStat = fs.lstatSync(targetDir);
  if (targetStat.isSymbolicLink() || !targetStat.isDirectory()) {
    throw new Error(`${label} must be a regular directory: ${targetDir}`);
  }
}

function listSkillBundleFiles(bundleDir, repoRoot) {
  const rootStat = fs.lstatSync(bundleDir);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    throw new Error(`Skill bundle must be a regular directory: ${bundleDir}`);
  }
  assertRepositoryContainment(bundleDir, repoRoot, 'Skill bundle');
  const files = [];
  function visit(currentDir, relativeDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })
      .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      const relativePath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) {
        throw new Error(`Skill bundle contains a symlink: ${fullPath}`);
      }
      if (entry.isDirectory()) {
        visit(fullPath, relativePath);
      } else if (entry.isFile()) {
        files.push(relativePath);
      } else {
        throw new Error(`Skill bundle contains a non-regular file: ${fullPath}`);
      }
    }
  }
  visit(bundleDir, '');
  return files.sort();
}

function discoverArtifacts(repoRoot = REPO_ROOT) {
  const artifacts = [];
  const phasesDir = path.join(repoRoot, 'phases');
  if (!fs.existsSync(phasesDir)) return artifacts;
  const VALID_TYPES = ['skill', 'prompt', 'agent'];
  for (const phaseDirName of fs.readdirSync(phasesDir).sort()) {
    const phaseMatch = phaseDirName.match(/^([0-9]{2})-([a-z0-9-]+)$/);
    if (!phaseMatch) continue;
    const phaseId = parseInt(phaseMatch[1], 10);
    const phaseDir = path.join(phasesDir, phaseDirName);
    for (const lessonDirName of fs.readdirSync(phaseDir).sort()) {
      const lessonMatch = lessonDirName.match(/^([0-9]{2})-([a-z0-9-]+)$/);
      if (!lessonMatch) continue;
      const lessonId = parseInt(lessonMatch[1], 10);
      const lessonRel = `phases/${phaseDirName}/${lessonDirName}`;
      const outputsDir = path.join(phaseDir, lessonDirName, 'outputs');
      if (fs.existsSync(outputsDir)) {
        assertRepositoryContainment(outputsDir, repoRoot, 'Lesson outputs');
        const entries = fs.readdirSync(outputsDir, { withFileTypes: true })
          .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
        for (const entry of entries) {
          if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
          const file = entry.name;
          const stem = file.replace(/\.md$/, '');
          const type = VALID_TYPES.find(t => stem.startsWith(`${t}-`));
          if (!type) continue;
          let meta = {};
          try {
            meta = parseFrontmatter(fs.readFileSync(path.join(outputsDir, file), 'utf8')) || {};
          } catch (_) {}
          artifacts.push({
            kind: type,
            name: (meta.name || stem).trim(),
            description: (meta.description || '').trim(),
            tags: Array.isArray(meta.tags) ? meta.tags : [],
            phase: phaseId,
            lesson: lessonId,
            lessonPath: lessonRel,
            file: `${lessonRel}/outputs/${file}`,
          });
        }
        for (const entry of entries) {
          if (!entry.isDirectory()) continue;
          const bundleDir = path.join(outputsDir, entry.name);
          const skillPath = path.join(bundleDir, 'SKILL.md');
          if (!fs.existsSync(skillPath)) continue;
          const files = listSkillBundleFiles(bundleDir, repoRoot);
          if (!files.includes('SKILL.md')) continue;
          let meta = {};
          try {
            meta = parseFrontmatter(fs.readFileSync(skillPath, 'utf8')) || {};
          } catch (_) {}
          artifacts.push({
            kind: 'skill',
            name: (meta.name || entry.name).trim(),
            description: (meta.description || '').trim(),
            tags: Array.isArray(meta.tags) ? meta.tags : [],
            version: (meta.version || '').trim(),
            ...(meta.license && { license: String(meta.license).trim() }),
            ...(meta.compatibility && { compatibility: String(meta.compatibility).trim() }),
            ...(meta['allowed-tools'] && { allowedTools: String(meta['allowed-tools']).trim() }),
            phase: phaseId,
            lesson: lessonId,
            lessonPath: lessonRel,
            file: `${lessonRel}/outputs/${entry.name}/SKILL.md`,
            bundle: true,
            bundlePath: `${lessonRel}/outputs/${entry.name}`,
            files,
          });
        }
      }
      const missionPath = path.join(phaseDir, lessonDirName, 'mission.md');
      if (fs.existsSync(missionPath)) {
        let firstLine = '';
        try {
          firstLine = fs.readFileSync(missionPath, 'utf8').split(/\r?\n/)[0].replace(/^#\s+/, '').trim();
        } catch (_) {}
        artifacts.push({
          kind: 'mission',
          name: firstLine || `${lessonDirName} mission`,
          description: '',
          tags: [],
          phase: phaseId,
          lesson: lessonId,
          lessonPath: lessonRel,
          file: `${lessonRel}/mission.md`,
        });
      }
    }
  }
  return artifacts;
}

// ─── Main build ──────────────────────────────────────────────────────
// Write the git ref this deploy was built from, so lesson.html fetches docs
// from the right branch (PR previews render their own edits, not main).
function resolveRef() {
  let ref = process.env.VERCEL_GIT_COMMIT_REF || '';
  if (!ref) {
    try {
      ref = require('child_process')
        .execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' })
        .trim();
    } catch (e) { ref = ''; }
  }
  if (!ref || ref === 'HEAD') ref = 'main';
  return ref;
}

function sourceRevision() {
  if (process.env.VERCEL_ENV === 'production') return 'main';
  if (process.env.VERCEL_ENV === 'preview') {
    const sha = String(process.env.VERCEL_GIT_COMMIT_SHA || '').trim();
    return /^[0-9a-f]{7,40}$/i.test(sha) ? sha : resolveRef();
  }
  return 'main';
}

// Write the repo this deploy was built from, so lesson.html fetches docs out of
// the checkout that produced the site. Without this a fork serves upstream's
// lesson markdown and its own edits — translations included — never appear.
// Vercel exports the owner/slug directly; GitHub Pages exports neither, so fall
// back to GITHUB_REPOSITORY and then to the origin remote.
let resolvedRepo = null;

function resolveRepo() {
  // Memoized: githubSourceUrl() runs once per lesson, and without this the
  // `git remote` fallback would spawn a subprocess for every one of them.
  if (resolvedRepo !== null) return resolvedRepo;
  let repo = process.env.GITHUB_REPOSITORY || '';   // set by GitHub Actions
  if (!repo) {
    try {
      const url = require('child_process')
        .execSync('git remote get-url origin', { encoding: 'utf8' })
        .trim();
      // Handles https://…/owner/repo.git, git@host:owner/repo.git, and the
      // host-alias form multi-account SSH configs produce.
      const m = url.match(/[:/]([^/:]+\/[^/]+?)(?:\.git)?$/);
      if (m) repo = m[1];
    } catch (e) { repo = ''; }
  }
  resolvedRepo = repo || 'rohitg00/ai-engineering-from-scratch';
  return resolvedRepo;
}

function sourceRepository() {
  const ownerValue = String(process.env.VERCEL_GIT_REPO_OWNER || '').trim();
  const repoValue = String(process.env.VERCEL_GIT_REPO_SLUG || '').trim();
  const ownerOk = /^[A-Za-z0-9-]+$/.test(ownerValue);
  const repoOk = /^[A-Za-z0-9_.-]+$/.test(repoValue);
  if (ownerOk && repoOk) return { owner: ownerValue, repo: repoValue };
  const [fallbackOwner, fallbackRepo] = resolveRepo().split('/');
  return {
    owner: ownerOk ? ownerValue : fallbackOwner,
    repo: repoOk ? repoValue : fallbackRepo,
  };
}

function githubSourceUrl(relativePath, view = 'tree') {
  const { owner, repo } = sourceRepository();
  const revision = sourceRevision()
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  const cleanPath = String(relativePath || '')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  const sourceView = view === 'blob' ? 'blob' : 'tree';
  return `https://github.com/${owner}/${repo}/${sourceView}/${revision}/${cleanPath}`;
}

function writeBuildMeta() {
  const revision = sourceRevision();
  const repository = sourceRepository();
  const js = '// Auto-generated by build.js on each deploy — do not edit.\n'
    + 'window.__AIFS_REF = ' + JSON.stringify(revision) + ';\n'
    + 'window.__AIFS_REPO = ' + JSON.stringify(repository.owner + '/' + repository.repo) + ';\n'
    + 'window.__AIFS_SOURCE = ' + JSON.stringify({ ...repository, revision }) + ';\n';
  fs.writeFileSync(path.join(__dirname, 'build-meta.js'), js, 'utf8');
  console.log('   wrote build-meta.js (ref: ' + revision + ', repo: ' + repository.owner + '/' + repository.repo + ')');
}

// ─── langs.js: language switcher options, from the canonical registry ────
function writeLangs() {
  const regPath = path.join(REPO_ROOT, 'languages.json');
  let langs = [{ code: 'en', native: 'English' }];
  if (fs.existsSync(regPath)) {
    const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    // Contributor-managed languages can appear without opting their lessons
    // into automatic translation. Missing lessons still fall back to English.
    langs = reg.languages
      .filter(l => l.source || l.ci || l.site)
      .map(l => (l.dir ? { code: l.code, native: l.native, dir: l.dir } : { code: l.code, native: l.native }));
  }
  const js = '// Auto-generated by build.js from languages.json — do not edit.\n'
    + 'window.AIFS_LANGS = ' + JSON.stringify(langs) + ';\n';
  fs.writeFileSync(path.join(__dirname, 'langs.js'), js, 'utf8');
  console.log('   wrote langs.js (' + langs.length + ' languages)');
}

function build() {
  console.log('📖 Reading source files...');
  writeBuildMeta();
  writeLangs();
  writeFigureManifest();
  syncMenuTotal();

  const readme = fs.readFileSync(README_PATH, 'utf8');
  const roadmap = fs.readFileSync(ROADMAP_PATH, 'utf8');
  const glossary = fs.readFileSync(GLOSSARY_PATH, 'utf8');

  console.log('🔍 Parsing ROADMAP.md...');
  const roadmapStatuses = parseRoadmap(roadmap);

  console.log('🔍 Parsing README.md...');
  const phases = parseReadme(readme, roadmapStatuses);
  const roadmapPrereqs = parseCurriculumPrereqs(readme, phases);

  console.log('Parsing focused learning paths...');
  const learningPaths = parseLearningPaths(REPO_ROOT, phases);

  console.log('🔍 Parsing glossary/terms.md...');
  const glossaryTerms = parseGlossary(glossary);

  console.log('🔍 Discovering outputs + Phase 14 missions...');
  const artifacts = discoverArtifacts();

  console.log('🎓 Parsing certification programs...');
  const certifications = parseCertifications();
  writeCertificationData(certifications);

  console.log('📚 Extracting lesson summaries + keywords from docs/en.md...');
  const { summarized, withKeywords, lessonMinutes } = annotateLessonMeta(phases);

  console.log('🔎 Generating lesson and certification SEO manifests...');
  const seoManifests = writeSeoArtifacts(phases, certifications, learningPaths);

  console.log('Writing comparison and how-to pages...');
  const comparisons = writeCompare({ siteDir: __dirname, terms: glossaryTerms });
  console.log(`   wrote ${comparisons.pages.filter(page => page.type === 'comparison').length} comparisons and ${comparisons.pages.filter(page => page.type === 'guide').length} how-to guides`);

  console.log('Writing glossary term pages and phase hubs...');
  const cheatsheetTopics = loadTopics();
  const cheatsheetCoverage = coverage(cheatsheetTopics);
  const hubs = writeHubs({
    comparisons: comparisons.map.terms,
    cheatsheets: cheatsheetCoverage.phases,
    phases,
    prerequisites: roadmapPrereqs,
    glossary: glossaryTerms,
    categories: GLOSSARY_CATEGORY_ORDER,
    lessonManifest: seoManifests.lessonManifest,
    minutes: lessonMinutes,
    dates: pathDates(),
    termDates: headingDates('glossary/terms.md', glossarySlug),
  });
  for (const hub of hubs.phaseModels) phases.find(phase => phase.id === hub.id).hub = hub.href;

  console.log('Writing cheat sheets...');
  const cheatsheets = writeCheatsheets({ siteDir: __dirname });
  hubs.cheatsheetPages = cheatsheets.pages;
  hubs.cheatsheetTopics = cheatsheets.topics;
  console.log(`   wrote ${cheatsheets.topics.length} cheat sheet posters`);
  console.log('Writing practice problems...');
  const practice = writePractice({ siteDir: __dirname, dates: pathDates() });
  hubs.practicePages = practice.pages;
  hubs.practice = practice;
  console.log(`   wrote ${practice.problems.length} practice problems in ${practice.tracks.length} tracks`);
  console.log('Writing the playground map and bundle...');
  hubs.playground = writePlayground({ siteDir: __dirname, practice: practice.map.lessons, optional: true, log: line => console.log(`   ${line}`) });
  console.log('Writing pre-rendered lesson code...');
  const lessonCode = writeLessonCode({ siteDir: __dirname });
  console.log(lessonCode.skipped ? '   skipped: Shiki is not installed' : `   wrote ${lessonCode.blocks} code blocks for ${lessonCode.files.size} lessons`);
  console.log('Writing interview pages...');
  const interviews = writeInterviews({ siteDir: __dirname });
  hubs.interviewPages = interviews.pages;
  hubs.interviews = interviews;
  hubs.comparePages = comparisons.pages;
  hubs.credits = writeCredits({ siteDir: __dirname }).page;
  console.log(`   wrote the free credits page with ${hubs.credits.count} programs`);
  fs.writeFileSync(path.join(__dirname, 'lesson-terms.json'), JSON.stringify({ lessons: hubs.lessonTerms, interviews: interviews.map.lessons, comparisons: comparisons.map.lessons }) + '\n', 'utf8');
  console.log(`   wrote ${interviews.questions.length} interview questions and ${interviews.scenarios.length} scenarios`);
  const glossaryPage = path.join(__dirname, 'glossary.html');
  replaceGeneratedDiscovery(glossaryPage, GLOSSARY_JSONLD_START, GLOSSARY_JSONLD_END, hubs.glossaryJsonLd);
  replaceGeneratedDiscovery(glossaryPage, GLOSSARY_INDEX_START, GLOSSARY_INDEX_END, hubs.glossaryIndex);

  // Stats
  let totalLessons = 0;
  let completeLessons = 0;
  phases.forEach(p => {
    totalLessons += p.lessons.length;
    completeLessons += p.lessons.filter(l => l.status === 'complete').length;
  });

  console.log(`\n📊 Stats:`);
  console.log(`   Phases: ${phases.length}`);
  console.log(`   Lessons: ${totalLessons}`);
  console.log(`   Complete: ${completeLessons}`);
  console.log(`   Summaries: ${summarized}, Keywords: ${withKeywords}`);
  console.log(`   Glossary terms: ${glossaryTerms.length}`);
  console.log(`   Artifacts: ${artifacts.length}`);
  console.log(`   Curriculum edges: ${Object.values(roadmapPrereqs).reduce((sum, ids) => sum + ids.length, 0)}`);
  console.log(`   Focused learning paths: ${learningPaths.length}`);
  console.log(`   Certification tracks: ${certifications.tracks.length}`);
  console.log(`   Certification lessons: ${Object.keys(certifications.lessonsByPath).length}`);
  console.log(`   Practice assessments: ${Object.keys(certifications.assessmentsById).length}`);

  // Generate data.js
const output = `// Auto-generated by build.js — do not edit manually.
// Last built: ${new Date().toISOString()}

const ROADMAP_PREREQS = ${JSON.stringify(roadmapPrereqs, null, 2)};

const PHASES = ${JSON.stringify(phases, null, 2)};

const LEARNING_PATHS = ${JSON.stringify(learningPaths, null, 2)};

const GLOSSARY_CATEGORY_ORDER = ${JSON.stringify(GLOSSARY_CATEGORY_ORDER, null, 2)};

const GLOSSARY = ${JSON.stringify(glossaryTerms, null, 2)};

const ARTIFACTS = ${JSON.stringify(artifacts, null, 2)};
`;

  fs.writeFileSync(OUTPUT_PATH, output, 'utf8');
  console.log(`\n✅ Generated ${OUTPUT_PATH}`);

  syncCounts(totalLessons, phases.length, artifacts.length);
  const facts = courseFacts({
    lessons: totalLessons,
    phases: phases.length,
    updated: Object.values(seoManifests.lessonManifest.lessons).map(entry => entry.dateModified || '').sort().pop() || '',
  });
  syncCourseFacts({
    ...facts,
    'glossary-terms': String(glossaryTerms.length),
    'glossary-categories': String(new Set(glossaryTerms.map(term => term.category)).size),
  });
  writeSponsorsPage();
  writeLandscape();
  syncCertificationStats(certifications);
  syncHomeProof();
  syncReadme(totalLessons);
  const projects = buildProjectData().projects;
  hubs.projects = projects;
  writeSitemap(seoManifests.lessonManifest, glossaryTerms.length, certifications, projects, hubs, pathDates());
  writeLlms(phases, glossaryTerms.length, artifacts.length, certifications, seoManifests.lessonManifest, hubs, facts);
  const manuals = readyManualIds().map(id => readJson(path.join(REPO_ROOT, 'manuals', id, 'manual.json')));
  writeSocialCards({
    lessons: totalLessons,
    phases: phases.length,
    skills: artifacts.filter(artifact => artifact.kind === 'skill').length,
    prompts: artifacts.filter(artifact => artifact.kind === 'prompt').length,
    terms: glossaryTerms.length,
    tracks: certifications.tracks.length,
  }, projects, manuals, hubs);
}

function writeSocialCards(stats, projects, manuals, hubs) {
  const terms = hubs.termModels.filter(model => model.page).map(model => model.term);
  const hubPhases = hubs.phaseModels.map(phase => ({ id: phase.id, name: phase.name, slug: phase.slug, lessons: phase.lessons.length, description: phase.lede }));
  const cards = socialCards({ stats, projects, manuals, terms, phases: hubPhases });
  fs.writeFileSync(SOCIAL_CARDS_OUTPUT_PATH, JSON.stringify({ version: 1, cards }) + '\n', 'utf8');
  console.log(`   wrote og-cards.json (${Object.keys(cards).length} social cards)`);
}

function readyManualIds() {
  const root = path.join(REPO_ROOT, 'manuals');
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !/^[_.]/.test(entry.name))
    .filter(entry => {
      const file = path.join(root, entry.name, 'manual.json');
      if (!fs.existsSync(file)) return false;
      const manual = readJson(file);
      return manual.id === entry.name && manual.status === 'ready';
    })
    .map(entry => entry.name)
    .sort();
}

// ─── sitemap.xml from the same SEO manifest the lesson route renders ─────
function hubPageSources(kind, page, hubs) {
  const file = String(page.file || '');
  const id = file.replace(/\.html$/, '');
  if (kind === 'phase') {
    const model = (hubs.phaseModels || []).find(phase => phase.href === page.href);
    return model && model.lessons.length ? [model.lessons[0].path.split('/').slice(0, 2).join('/')] : [];
  }
  if (kind === 'glossary') return ['glossary/terms.md'];
  if (kind === 'cheatsheets') return id === 'index' ? ['cheatsheets'] : [`cheatsheets/${id}.md`, `cheatsheets/evidence/${id}.md`];
  if (kind === 'practice') {
    if (id === 'index') return ['practice'];
    if (!id.startsWith('tracks/')) return [`practice/${id}`];
    const track = ((hubs.practice && hubs.practice.tracks) || []).find(item => `tracks/${item.id}` === id);
    return Array.from(new Set(['practice/collections.json'].concat(track ? track.problems.flatMap(problem => problem.sources) : [])));
  }
  if (kind === 'interviews') {
    if (id === 'index') return ['interviews'];
    const source = item => (item.kind === 'scenario' ? path.posix.dirname(item.file) : item.file);
    const items = (hubs.interviews && hubs.interviews.items) || [];
    return id.includes('/') ? items.filter(item => `${item.card}/${item.id}` === id).map(source) : items.filter(item => item.card === id).map(source);
  }
  return [];
}

function writeHubSitemaps(hubs, siteDir = __dirname, latest = () => '') {
  const entries = (kind, pages, priority) => (pages || []).map(page => ({ loc: page.href, priority, freq: 'monthly', lastmod: page.updated || latest(hubPageSources(kind, page, hubs)) }));
  return [
    ['sitemap-phases.xml', entries('phase', hubs.phasePages, '0.8')],
    ['sitemap-glossary.xml', entries('glossary', hubs.termPages, '0.5')],
    ['sitemap-cheatsheets.xml', entries('cheatsheets', hubs.cheatsheetPages, '0.5')],
    ['sitemap-practice.xml', entries('practice', hubs.practicePages, '0.6')],
    ['sitemap-interviews.xml', entries('interviews', hubs.interviewPages, '0.6')],
    ['sitemap-compare.xml', (hubs.comparePages || []).map(page => ({ loc: page.href, priority: '0.7', freq: 'monthly', lastmod: page.lastmod }))],
    ['sitemap-credits.xml', hubs.credits ? [{ loc: hubs.credits.href, priority: '0.6', freq: 'weekly', lastmod: hubs.credits.lastmod }] : []],
  ].filter(([, urls]) => urls.length).map(([name, urls]) => {
    fs.writeFileSync(path.join(siteDir, name), urlsetXml(urls), 'utf8');
    return name;
  });
}

const STATIC_PAGE_SOURCES = {
  '/': ['site/index.html', 'README.md'],
  '/catalog.html': ['site/catalog.html', 'README.md'],
  '/roadmap': ['site/roadmap.html', 'ROADMAP.md'],
  '/learning-paths.html': ['site/learning-paths.html', 'learning-paths'],
  '/blogs': ['site/blogs.html'],
  '/about.html': ['site/about.html'],
  '/skills.html': ['site/skills.html', 'skills'],
  '/inside-an-ai-agent.html': ['site/inside-an-ai-agent.html'],
  '/inside-a-decompiler.html': ['site/inside-a-decompiler.html'],
  '/inside-an-llm-serving-gpu.html': ['site/inside-an-llm-serving-gpu.html'],
  '/how-to-learn.html': ['site/how-to-learn.html'],
  '/whats-new.html': ['site/whats-new.html', 'CHANGELOG.md'],
  '/developer.html': ['site/developer.html', 'site/developer.md'],
  '/contact.html': ['site/contact.html'],
  '/privacy.html': ['site/privacy.html'],
  '/sponsors.html': ['site/sponsors.html', 'SPONSORS.md'],
  '/landscape.html': ['site/landscape.html', 'landscape'],
  '/glossary.html': ['site/glossary.html', 'glossary/terms.md'],
  '/certifications.html': ['site/certifications.html', 'certifications'],
  '/manuals.html': ['manuals'],
};

function writeSitemap(lessonManifest, glossaryCount, certifications, projects, hubs, latest = () => '') {
  const urls = [
    { loc: '/', priority: '1.0', freq: 'weekly' },
    { loc: '/catalog.html', priority: '0.8', freq: 'weekly' },
    { loc: '/roadmap', priority: '0.7', freq: 'monthly' },
    { loc: '/learning-paths.html', priority: '0.8', freq: 'monthly' },
    { loc: '/blogs', priority: '0.7', freq: 'daily' },
    { loc: '/about.html', priority: '0.5', freq: 'yearly' },
    { loc: '/skills.html', priority: '0.7', freq: 'monthly' },
    { loc: '/inside-an-ai-agent.html', priority: '0.7', freq: 'monthly' },
    { loc: '/inside-a-decompiler.html', priority: '0.7', freq: 'monthly' },
    { loc: '/inside-an-llm-serving-gpu.html', priority: '0.7', freq: 'monthly' },
    { loc: '/how-to-learn.html', priority: '0.8', freq: 'monthly' },
    { loc: '/whats-new.html', priority: '0.6', freq: 'weekly' },
    { loc: '/developer.html', priority: '0.6', freq: 'monthly' },
    { loc: '/contact.html', priority: '0.3', freq: 'yearly' },
    { loc: '/privacy.html', priority: '0.3', freq: 'yearly' },
    { loc: '/sponsors.html', priority: '0.5', freq: 'monthly' },
    { loc: '/landscape.html', priority: '0.7', freq: 'weekly' },
  ];
  if (glossaryCount > 0) urls.push({ loc: '/glossary.html', priority: '0.6', freq: 'monthly' });
  if (certifications && certifications.programs && certifications.programs.length) {
    urls.push({ loc: '/certifications.html', priority: '0.9', freq: 'weekly' });
    for (const track of certifications.tracks) {
      urls.push({ loc: '/certification?id=' + encodeURIComponent(track.id), priority: '0.8', freq: 'monthly', lastmod: latest(track.sourcePath) });
    }
    for (const lesson of Object.values(certifications.lessonsByPath)) {
      urls.push({ loc: '/lesson?path=' + encodeURIComponent(lesson.path), priority: '0.7', freq: 'monthly', lastmod: (lessonManifest.lessons[lesson.path] || {}).dateModified });
    }
  }
  for (const lesson of Object.values(lessonManifest.lessons || {})) {
    if (lesson.context && lesson.context.kind === 'course') {
      urls.push({ loc: lessonLocation(lesson.path), priority: '0.6', freq: 'monthly', lastmod: lesson.dateModified });
    }
  }
  const manualIds = readyManualIds();
  if (manualIds.length) {
    urls.push({ loc: '/manuals.html', priority: '0.7', freq: 'monthly' });
    for (const id of manualIds) urls.push({ loc: `/manual-${id}.html`, priority: '0.7', freq: 'monthly', lastmod: latest(`manuals/${id}`) });
  }
  if (projects.length) urls.push({ loc: '/projects', priority: '0.8', freq: 'weekly', lastmod: latest('site/projects.html', 'projects') });
  for (const project of projects) {
    urls.push({ loc: projectPath(project.id), priority: '0.6', freq: 'monthly', lastmod: latest(project.path) });
  }
  for (const url of urls) {
    if (!url.lastmod && STATIC_PAGE_SOURCES[url.loc]) url.lastmod = latest(STATIC_PAGE_SOURCES[url.loc]);
  }
  fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), urlsetXml(urls), 'utf8');
  console.log(`   wrote sitemap.xml (${urls.length} URLs, ${urls.filter(url => url.lastmod).length} with lastmod)`);
  const hubSitemaps = writeHubSitemaps(hubs, __dirname, latest);
  writeLanguageSitemaps(lessonManifest, __dirname, hubSitemaps);
}

function urlsetXml(urls) {
  const body = urls.map(u =>
    `  <url>\n    <loc>${SITE_ORIGIN}${u.loc.replace(/&/g, '&amp;')}</loc>\n` +
    (u.lastmod ? `    <lastmod>${u.lastmod}</lastmod>\n` : '') +
    `    <changefreq>${u.freq}</changefreq>\n` +
    `    <priority>${u.priority}</priority>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function sitemapLastmod(file) {
  if (!fs.existsSync(file)) return '';
  return (fs.readFileSync(file, 'utf8').match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g) || []).map(tag => tag.slice(9, 19)).sort().pop() || '';
}

function translatedLessons(lessonManifest) {
  const lessons = Object.values(lessonManifest.lessons || {});
  return TRANSLATION_LANGUAGES
    .filter(isIndexedLanguage)
    .map(lang => [lang, lessons.filter(entry => (entry.translations || []).includes(lang))])
    .filter(([, entries]) => entries.length > 0);
}

function writeLanguageSitemaps(lessonManifest, siteDir = __dirname, hubSitemaps = []) {
  const files = [];
  for (const [lang, entries] of translatedLessons(lessonManifest)) {
    const urls = entries.map(entry => ({ loc: `${lessonLocation(entry.path)}${lessonCleanPath(entry.path) ? '?' : '&'}lang=${lang}`, priority: '0.5', freq: 'monthly', lastmod: entry.dateModified }));
    const name = `sitemap-lessons-${lang}.xml`;
    fs.writeFileSync(path.join(siteDir, name), urlsetXml(urls), 'utf8');
    files.push(name);
  }
  for (const name of fs.readdirSync(siteDir)) {
    if (/^sitemap-lessons-[A-Za-z-]+\.xml$/.test(name) && !files.includes(name)) fs.unlinkSync(path.join(siteDir, name));
  }
  const sitemaps = ['sitemap.xml'].concat(hubSitemaps, files).map(name => {
    const lastmod = sitemapLastmod(path.join(siteDir, name));
    return `  <sitemap>\n    <loc>${SITE_ORIGIN}/${name}</loc>\n${lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ''}  </sitemap>`;
  }).join('\n');
  fs.writeFileSync(path.join(siteDir, 'sitemap-index.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps}\n</sitemapindex>\n`, 'utf8');
  console.log(`   wrote sitemap-index.xml (${files.length} translated lesson sitemaps)`);
  return files;
}

// ─── llms.txt: a link-rich map of the curriculum for AI agents ───────────
function translationLlms(lessonManifest) {
  const translated = translatedLessons(lessonManifest);
  if (!translated.length) return '';
  let out = `## Lesson translations\n`;
  out += `Course lessons are also published in ${translated.length} languages: ${translated.map(([lang, entries]) => `${lang} (${NATIVE_NAMES[lang]}, ${entries.length} lessons)`).join(', ')}. Certification lessons, projects, and site pages are English only.\n\n`;
  out += `- Reader page: ${SITE_ORIGIN}/learn/<phase>/<lesson>?lang=<code>, with its own canonical URL and hreflang alternates\n`;
  out += `- Markdown: request the reader page with Accept: text/markdown, or GET ${SITE_ORIGIN}/api/v1/resource?path=<lesson path>&lang=<code>\n`;
  out += `- Raw source: ${TRANSLATION_SOURCE}/<code>/<lesson path>/docs/<code>.md\n`;
  out += `- Translated lesson sitemaps: \`${SITE_ORIGIN}/sitemap-index.xml\`\n\n`;
  return out;
}

function hubLlms(hubs) {
  let out = `## Phase overviews\n`;
  out += `Each phase has an overview page with its lessons, prerequisites, glossary terms, and a short FAQ. \n\n`;
  for (const phase of hubs.phaseModels) out += `- [${phase.headline}](${SITE_ORIGIN}${phase.href}): ${phase.label}\n`;
  out += `\n## Glossary term pages\n`;
  out += `${hubs.termPages.length} glossary terms have their own page with the definition, why it matters, common confusion and the lessons that teach it. Sitemap: \`${SITE_ORIGIN}/sitemap-glossary.xml\`\n\n`;
  for (const model of (hubs.termModels || []).filter(model => model.page)) out += `- [${model.term.term}](${SITE_ORIGIN}${model.href}): ${model.blurb}\n`;
  out += `\n`;
  if (hubs.cheatsheetTopics && hubs.cheatsheetTopics.length) {
    out += `## Cheat sheets\n`;
    out += `${hubs.cheatsheetTopics.length} one-page posters with the tasks, commands, annotated code, diagrams, defaults and fixes for one topic. Every fact comes from a lesson, a manual or a project of the course. [Cheat sheet index](${SITE_ORIGIN}/cheatsheets)\n\n`;
    for (const topic of hubs.cheatsheetTopics) out += `- [${topic.title}](${SITE_ORIGIN}${topic.href}): ${topic.subtitle}\n`;
    out += `\n`;
  }
  if (hubs.practice && hubs.practice.problems.length) {
    const labels = { implement: 'Implement', research: 'Research', train: 'Train', lab: 'Lab' };
    out += `## Practice tasks\n`;
    out += `${hubs.practice.problems.length} practice tasks ask the learner to implement code from a lesson, implement a method from a research paper, train a tiny model to a target, or run an experiment and answer with numbers. Python with numpy runs the checks in the browser. Each page holds the statement only. [Practice index](${SITE_ORIGIN}/practice) \`python3 scripts/practice/run.py <id> <file>\` runs the checks offline. Sitemap: \`${SITE_ORIGIN}/sitemap-practice.xml\`\n\n`;
    for (const kind of Object.keys(labels)) {
      const list = hubs.practice.problems.filter(problem => problem.meta.kind === kind);
      if (!list.length) continue;
      out += `### ${labels[kind]}\n\n`;
      for (const problem of list) out += `- [${problem.meta.title}](${SITE_ORIGIN}${problem.href}) (${problem.meta.difficulty}): ${problem.meta.summary} From [${problem.lessonTitle}](${canonicalLessonUrl(problem.meta.lesson)})\n`;
      out += `\n`;
    }
    if (hubs.practice.tracks.length) {
      out += `### Tracks\n\n`;
      for (const track of hubs.practice.tracks) out += `- [${track.title}](${SITE_ORIGIN}${track.href}): ${track.summary} ${track.problems.length} tasks in order.\n`;
      out += `\n`;
    }
  }
  if (hubs.interviews && hubs.interviews.items.length) {
    const built = hubs.interviews;
    out += `## Interview questions and scenarios\n`;
    out += `${built.questions.length} interview questions and ${built.scenarios.length} incident scenarios in ${built.cards.length} cards. Each question page holds the prompt, then the short answer, the full answer, the follow-ups and the common wrong answers in folded sections. Each scenario page shows its evidence listings in order. Every number in an answer comes from a lesson, a manual section or a capture file in the repository. [Interviews index](${SITE_ORIGIN}/interviews) [Interviews JSON](${SITE_ORIGIN}/api/interviews.json) Sitemap: \`${SITE_ORIGIN}/sitemap-interviews.xml\`\n\n`;
    for (const card of built.cards) {
      const items = built.byCard.get(card.id);
      if (!items.length) continue;
      out += `### [${card.title}](${SITE_ORIGIN}/interviews/${card.id})\n\n`;
      for (const item of items) out += `- [${item.data.title}](${SITE_ORIGIN}/interviews/${item.card}/${item.id}) (level ${item.data.level}, ${item.kind === 'scenario' ? 'scenario' : item.data.kind})\n`;
      out += `\n`;
    }
  }
  const entryPages = (hubs.comparePages || []).filter(page => page.entry);
  const sections = [
    ['comparison', 'Comparisons', 'comparisons of AI tools, techniques and courses. Each page opens with the short answer and has a comparison table, an FAQ and the lessons that teach the topic', 'compare'],
    ['guide', 'How-to guides', 'step-by-step guides. Each page opens with the short answer, and every step names the lessons that teach it', 'how-to'],
  ];
  for (const [type, heading, summary, base] of sections) {
    const pages = entryPages.filter(page => page.type === type);
    if (!pages.length) continue;
    out += `## ${heading}\n`;
    out += `${pages.length} ${summary}. [${heading} index](${SITE_ORIGIN}/${base}) Sitemap: \`${SITE_ORIGIN}/sitemap-compare.xml\`\n\n`;
    for (const page of pages) out += `- [${page.entry.data.title}](${SITE_ORIGIN}${page.href}): ${page.entry.data.description} Updated ${page.lastmod}.\n`;
    out += `\n`;
  }
  return out;
}

function writeLlms(phases, glossaryCount, artifactCount, certifications, lessonManifest, hubs, facts = courseFacts({ lessons: 0, phases: phases.length })) {
  const rawOrigin = 'https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/' + resolveRef();
  let total = 0;
  phases.forEach(p => { total += p.lessons.filter(l => lessonPath(l.url)).length; });
  let out = `# AI Engineering from Scratch\n\n`;
  out += `> A free, open-source curriculum that builds every core AI algorithm by hand — ${total} lessons across ${phases.length} phases, from linear algebra to autonomous agents. ${facts.languages}.\n\n`;
  out += `Canonical site: ${SITE_ORIGIN}\n`;
  out += `Source: https://github.com/rohitg00/ai-engineering-from-scratch\n`;
  out += `License: ${facts.license} (https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/LICENSE) · Price: free, no account\n`;
  out += `Programming languages: ${facts.languages}${facts.updatedIso ? ` · Lessons last updated: ${facts.updatedIso}` : ''}\n`;
  out += `Glossary terms: ${glossaryCount} · Reusable outputs (prompts/skills/agents): ${artifactCount}\n`;
  out += `Markdown: every page of this site linked in this file returns Markdown when requested with Accept: text/markdown, and at the same URL with .md appended to the path, before any query string (for example ${SITE_ORIGIN}/glossary/attention.md). HTML is the default.\n\n`;
  out += `## Developer resources\n`;
  out += `- [Developer documentation](${SITE_ORIGIN}/developer.html) — machine-readable site contracts and integration notes\n`;
  out += `- [OpenAPI description](${SITE_ORIGIN}/openapi.json) — read-only public resource inventory\n`;
  out += `- Sitemap: \`${SITE_ORIGIN}/sitemap.xml\` — canonical URL inventory\n`;
  out += `- [Contact](${SITE_ORIGIN}/contact.html) — maintainer and project contact route\n`;
  out += `- [Privacy](${SITE_ORIGIN}/privacy.html) — data and analytics policy\n\n`;
  out += translationLlms(lessonManifest);
  out += `Lesson routes include crawler-readable titles, summaries, navigation, and canonical URLs. Each raw markdown link below is the complete source text. Lesson directories may also include code/ (runnable implementation) and quiz.json.\n\n`;
  if (hubs.playground && !hubs.playground.skipped) {
    out += `${hubs.playground.browser} of the ${hubs.playground.lessons} lessons with code run their Python in the browser with Pyodide: the lesson page has a Run in browser button that opens the code in an editor and runs it. [Runnable lesson map](${SITE_ORIGIN}/playground-map.json) lists each lesson's code files and whether it runs in the browser.\n\n`;
  }
  for (const phase of phases) {
    out += `## Phase ${phase.id}: ${phase.name}\n`;
    if (phase.desc) out += `${phase.desc}\n`;
    out += `\n`;
    for (const l of phase.lessons) {
      const p = lessonPath(l.url);
      if (!p) continue;
      const note = l.summary ? ` — ${l.summary}` : '';
      out += `- [${l.name}](${canonicalLessonUrl(p)}) · [raw](${rawOrigin}/${p}/docs/en.md)${note}\n`;
    }
    out += `\n`;
  }
  out += hubLlms(hubs);
  if (hubs.projects && hubs.projects.length) {
    out += `## Projects\n`;
    out += `${hubs.projects.length} staged projects. Each one ends with a working tool, and each stage has a grader that runs on your computer. [Project catalog](${SITE_ORIGIN}/projects)\n\n`;
    for (const project of hubs.projects) out += `- [${project.title}](${SITE_ORIGIN}${projectPath(project.id)}): ${project.summary}\n`;
    out += `\n`;
  }
  out += `## Optional\n`;
  out += `- [AI Engineering from Scratch home page](${SITE_ORIGIN}/) — what the course covers and where to start\n`;
  out += `- [How to work through a lesson](${SITE_ORIGIN}/how-to-learn) — the parts of a lesson and the order to use them\n`;
  out += `- [What's new](${SITE_ORIGIN}/whats-new) — recent releases of the course\n`;
  out += `- [Skills](${SITE_ORIGIN}/skills) — agent skills that teach the course from a local clone\n`;
  out += `- [Inside an AI agent](${SITE_ORIGIN}/inside-an-ai-agent), [Inside a decompiler](${SITE_ORIGIN}/inside-a-decompiler), [Inside an LLM serving GPU](${SITE_ORIGIN}/inside-an-llm-serving-gpu) — interactive explainers\n`;
  out += `- [Catalog](${SITE_ORIGIN}/catalog.html) — full searchable lesson index\n`;
  out += `- [Blogs & Guides](${SITE_ORIGIN}/blogs) - articles and practical guides on AI engineering, developer tools, and building software\n`;
  out += `- [Roadmap](${SITE_ORIGIN}/roadmap) — prerequisite ordering across phases\n`;
  out += `- [AI Engineering Learning Paths](${SITE_ORIGIN}/learning-paths.html) — four core domain paths and six career routes connected to practical lessons\n`;
  if (glossaryCount > 0) out += `- [Glossary](${SITE_ORIGIN}/glossary.html) — plain-language definitions of ${glossaryCount} terms\n`;
  out += `- [Sponsor the project](${SITE_ORIGIN}/sponsors.html) — sponsorship tiers, rules, and current sponsors from SPONSORS.md\n`;
  out += `- [AI Engineering Landscape](${SITE_ORIGIN}/landscape.html) - open and closed source AI engineering tools by category, with the data in landscape/entries\n`;
  if (hubs.credits) out += `- [Free credits for builders](${SITE_ORIGIN}${hubs.credits.href}) - ${hubs.credits.count} free credit and perk programs for startups, open-source maintainers and researchers, each checked against the provider's page, with the data in credits/programs.json\n`;
  if (certifications && certifications.programs && certifications.programs.length) {
    out += `\n## Certification preparation\n`;
    out += `Independent, open-source practice material. Practice scores are not official exam scores and completion does not guarantee certification.\n\n`;
    for (const program of certifications.programs) {
      if (program.learnerGuidePath) out += `- [${program.name} learner guide](${rawOrigin}/${program.learnerGuidePath})\n`;
      if (program.tutorSkillPath) out += `- [${program.name} tutor contract](${rawOrigin}/${program.tutorSkillPath})\n`;
    }
    out += `- [Certification catalog](${SITE_ORIGIN}/certifications.html)\n`;
    for (const track of certifications.tracks) {
      out += `- [${track.credential || track.shortName || track.id}](${SITE_ORIGIN}/certification?id=${encodeURIComponent(track.id)})`;
      if (track.summary) out += ` — ${track.summary}`;
      out += `\n`;
    }
    const certRawOrigin = 'https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/' + resolveRef();
    for (const lesson of Object.values(certifications.lessonsByPath)) {
      out += `- [${lesson.name}](${SITE_ORIGIN}/lesson?path=${encodeURIComponent(lesson.path)}) · [raw](${certRawOrigin}/${lesson.path}/docs/en.md)`;
      if (lesson.summary) out += ` — ${lesson.summary}`;
      out += `\n`;
    }
  }
  fs.writeFileSync(path.join(__dirname, 'llms.txt'), out, 'utf8');
  console.log(`   wrote llms.txt`);
}

// ─── Regenerate README stats block + lessons badge from source ───────────
function syncReadme(lessons) {
  const readmePath = path.join(REPO_ROOT, 'README.md');
  if (!fs.existsSync(readmePath)) return;
  let md = fs.readFileSync(readmePath, 'utf8');
  const before = md;

  // Keep the lessons badge in sync with the live count (URL value + alt text)
  md = md.replace(/badge\/lessons-\d+-/g, `badge/lessons-${lessons}-`);
  md = md.replace(/alt="\d+ lessons"/g, `alt="${lessons} lessons"`);

  // Regenerate the traffic proof block from site/stats.json
  const statsPath = path.join(__dirname, 'stats.json');
  if (fs.existsSync(statsPath)) {
    try {
      const s = JSON.parse(fs.readFileSync(statsPath, 'utf8'));
      const fmt = n => Number(n).toLocaleString('en-US');
      const block =
        '<!-- STATS:START (generated from site/stats.json by build.js — do not edit by hand) -->\n' +
        `<p align="center"><sub><b>${fmt(s.visitors30d)}</b> readers &nbsp;·&nbsp; ` +
        `<b>${fmt(s.pageViews30d)}</b> page views in the last ${s.period} &nbsp;·&nbsp; ` +
        `as of ${s.updated}</sub></p>\n` +
        '<!-- STATS:END -->';
      const statsRe = /(?:<!-- STATS:START[\s\S]*?<!-- STATS:END -->|\[stats-start\]: #[\s\S]*?\[stats-end\]: #)/;
      if (statsRe.test(md)) {
        md = md.replace(statsRe, block);
      } else {
        // Self-heal: re-insert the block if the markers were removed/mangled
        md = md.replace(/\n(?=## Start here:|## How this works)/, `\n${block}\n\n`);
      }
    } catch (err) {
      console.warn(`⚠️  README stats sync skipped: ${err.message}`);
    }
  }

  if (md !== before) {
    fs.writeFileSync(readmePath, md, 'utf8');
    console.log('   synced README stats + lessons badge');
  }
}

// ─── Keep marketing counts in sync (single source of truth = this build) ──
function syncCourseFacts(facts, siteDir = __dirname) {
  for (const name of ['index.html', 'about.html', 'catalog.html', 'glossary.html']) {
    const file = path.join(siteDir, name);
    if (!fs.existsSync(file)) continue;
    const before = fs.readFileSync(file, 'utf8');
    const after = syncFacts(before, facts);
    if (after === before) continue;
    fs.writeFileSync(file, after, 'utf8');
    console.log(`   synced course facts in ${name}`);
  }
}

function syncCounts(lessons, phaseCount, outputs) {
  const counts = { lessons, phases: phaseCount, outputs };
  const targets = ['index.html', 'catalog.html', 'lesson.html', 'roadmap.html', 'learning-paths.html', 'about.html', 'cmdpalette.js']
    .map(f => path.join(__dirname, f))
    .concat(SPONSORS_SOURCE_PATH);
  for (const p of targets) {
    if (!fs.existsSync(p)) continue;
    const before = fs.readFileSync(p, 'utf8');
    const after = before.replace(/\b\d+(?=\s+(?:(?:AI engineering|free, open-source|free)\s+)?(lessons|phases|outputs)\b)/gi, (_, word) => counts[word.toLowerCase()]);
    if (after !== before) {
      fs.writeFileSync(p, after, 'utf8');
      console.log(`   synced counts in ${path.basename(p)}`);
    }
  }
}

if (require.main === module) {
  require('./lib/code').init().then(build).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  FIGURE_PROVIDER_ORDER,
  buildFigureProviderManifest,
  discoverFigureProviderOrder,
  discoverArtifacts,
  discoverUsedFigureIds,
  buildSeoManifests,
  annotateTranslations,
  annotateDates,
  urlsetXml,
  translationLlms,
  writeLanguageSitemaps,
  canonicalCertificationUrl,
  canonicalLessonUrl,
  certificationCatalog,
  certificationStats,
  githubSourceUrl,
  sourceRepository,
  lessonDocumentSeo,
  GLOSSARY_CATEGORY_ORDER,
  annotateLessonMeta,
  parseCurriculumPrereqs,
  parseGlossary,
  parseReadme,
  parseRoadmap,
  parseLearningPaths,
  parseCertifications,
  parseFrontmatter,
  renderCatalogDiscovery,
  renderCertificationDiscovery,
  renderSponsorsMarkdown,
  serializeFigureProviderManifest,
  writeFigureManifest,
  writeHubSitemaps,
  hubLlms,
};
