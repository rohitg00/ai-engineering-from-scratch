'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const LANGUAGE_NAMES = { py: 'Python', ts: 'TypeScript', rs: 'Rust', jl: 'Julia', go: 'Go' };
const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FACT_ELEMENT = /(<([a-z0-9]+)\b[^>]*\bdata-fact="([a-z-]+)"[^>]*>)[^<]*(<\/\2>)/g;
const CODE_SENTENCE = /\bCode in [A-Z][^.<"]*\./g;
const DATE_MODIFIED = /("dateModified": ")\d{4}-\d{2}-\d{2}(")/g;

function directories(dir) {
  return fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name) : [];
}

function programmingLanguages(root = ROOT) {
  const counts = new Map();
  const phases = path.join(root, 'phases');
  for (const phase of directories(phases)) {
    for (const lesson of directories(path.join(phases, phase))) {
      const code = path.join(phases, phase, lesson, 'code');
      if (!fs.existsSync(code)) continue;
      for (const file of fs.readdirSync(code)) {
        const match = /^main\.([a-z]+)$/.exec(file);
        if (match) counts.set(match[1], (counts.get(match[1]) || 0) + 1);
      }
    }
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([extension, lessons]) => ({ name: LANGUAGE_NAMES[extension] || extension, lessons }));
}

function licenseName(root = ROOT) {
  const file = path.join(root, 'LICENSE');
  const match = fs.existsSync(file) ? /^\s*(.+?)\s+License\b/m.exec(fs.readFileSync(file, 'utf8')) : null;
  return match ? match[1] : '';
}

function automaticTranslations(root = ROOT) {
  const file = path.join(root, 'languages.json');
  if (!fs.existsSync(file)) return 0;
  return JSON.parse(fs.readFileSync(file, 'utf8')).languages.filter(language => language.ci).length;
}

function joined(names, word) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${word} ${names[names.length - 1]}`;
}

function longDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

function courseFacts({ root = ROOT, lessons, phases, updated = '' }) {
  const names = programmingLanguages(root).map(language => language.name);
  return {
    lessons: String(lessons),
    phases: String(phases),
    languages: names.join(', '),
    'languages-and': joined(names, 'and'),
    'languages-or': joined(names, 'or'),
    'language-count': COUNT_WORDS[names.length] || String(names.length),
    license: licenseName(root),
    translations: String(automaticTranslations(root) || ''),
    updated: updated ? longDate(updated) : '',
    updatedIso: updated,
  };
}

function syncFacts(html, facts) {
  return html
    .replace(FACT_ELEMENT, (whole, open, tag, key, close) => (facts[key] ? `${open}${facts[key]}${close}` : whole))
    .replace(CODE_SENTENCE, () => `Code in ${facts['languages-and']}.`)
    .replace(DATE_MODIFIED, (whole, before, after) => (facts.updatedIso ? `${before}${facts.updatedIso}${after}` : whole));
}

module.exports = { programmingLanguages, licenseName, automaticTranslations, courseFacts, syncFacts, longDate };
