const fs = require('node:fs');
const path = require('node:path');
const { ORIGIN, SEARCH_PATH, AGENT_DIRECTIVE_MARKDOWN, agentDirectiveHtml, withAgentDirective, withMarkdownDirective } = require('./agent-directive');

const SEARCH_ENDPOINT = `${ORIGIN}${SEARCH_PATH}?q={query}`;
const SEARCH_DOCS = `${ORIGIN}/docs`;
const SEARCH_INSTRUCTIONS = 'Search this course with keywords or a natural-language question instead of crawling pages one by one. Results are passages from lessons, glossary terms, manuals, practice tasks, and interview questions, returned as Markdown with the URL of each source page.';
const MAX_QUERY = 300;
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;
const PER_PAGE = 2;
const SECOND_PASSAGE_WEIGHT = 0.9;
const HEADING_WEIGHT = 3;
const PAGE_WEIGHT = 0.5;
const KIND_WEIGHT = { lesson: 1.1 };
const K1 = 1.2;
const B = 0.75;
const STOPWORDS = new Set(('a an and are as at be but by can did do does for from had has have how i if in into is it its me my of on or ' +
  'our should so than that the their them then there these they this to was we were what when where which who why will with would you your').split(' '));

class SearchInputError extends Error {}

function stem(word) {
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us') && !word.endsWith('is')) return word.slice(0, -1);
  return word;
}

function tokenize(text) {
  const words = String(text || '').toLowerCase().match(/[a-z0-9]+(?:[+#]+)?/g) || [];
  return words.filter(word => !STOPWORDS.has(word)).map(stem);
}

function addTerms(counts, text, weight) {
  for (const term of tokenize(text)) counts.set(term, (counts.get(term) || 0) + weight);
}

function postingsOf(documents) {
  const postings = new Map();
  const lengths = new Array(documents.length);
  let total = 0;
  documents.forEach((counts, id) => {
    let length = 0;
    for (const [term, count] of counts) {
      length += count;
      if (!postings.has(term)) postings.set(term, []);
      postings.get(term).push(id, count);
    }
    lengths[id] = length;
    total += length;
  });
  return { postings, lengths, count: documents.length, average: documents.length ? total / documents.length : 0 };
}

function createIndex(passages) {
  const pageIds = new Map();
  const pages = [];
  const pageOf = new Array(passages.length);
  const documents = passages.map((passage, id) => {
    const counts = new Map();
    addTerms(counts, passage.title, HEADING_WEIGHT);
    addTerms(counts, passage.section, HEADING_WEIGHT);
    addTerms(counts, passage.text, 1);
    if (!pageIds.has(passage.url)) {
      pageIds.set(passage.url, pages.length);
      const page = new Map();
      addTerms(page, passage.title, HEADING_WEIGHT);
      pages.push(page);
    }
    pageOf[id] = pageIds.get(passage.url);
    const page = pages[pageOf[id]];
    addTerms(page, passage.section, 1);
    addTerms(page, passage.text, 1);
    return counts;
  });
  return { passages, pageOf, passage: postingsOf(documents), page: postingsOf(pages) };
}

function bm25(field, terms) {
  const scores = new Map();
  for (const term of terms) {
    const list = field.postings.get(term);
    if (!list) continue;
    const matches = list.length / 2;
    const idf = Math.log(1 + (field.count - matches + 0.5) / (matches + 0.5));
    for (let at = 0; at < list.length; at += 2) {
      const id = list[at];
      const frequency = list[at + 1];
      const norm = frequency + K1 * (1 - B + B * field.lengths[id] / field.average);
      scores.set(id, (scores.get(id) || 0) + idf * frequency * (K1 + 1) / norm);
    }
  }
  return scores;
}

function validate(args = {}) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new SearchInputError('Search arguments must be an object.');
  if (Object.keys(args).some(key => !['q', 'limit'].includes(key))) throw new SearchInputError('Supported search arguments are q and limit.');
  const { q, limit = DEFAULT_LIMIT } = args;
  if (typeof q !== 'string' || !q.trim()) throw new SearchInputError('q must be a nonempty string: keywords or a natural-language question.');
  if (q.length > MAX_QUERY) throw new SearchInputError(`q must be at most ${MAX_QUERY} characters.`);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw new SearchInputError(`limit must be an integer from 1 to ${MAX_LIMIT}.`);
  return { q: q.replace(/\s+/g, ' ').trim(), limit };
}

function searchIndex(index, args) {
  const { q, limit } = validate(args);
  const terms = [...new Set(tokenize(q))];
  const scores = bm25(index.passage, terms);
  const pageScores = bm25(index.page, terms);
  for (const [id, score] of scores) {
    const weight = KIND_WEIGHT[index.passages[id].kind] || 1;
    scores.set(id, weight * (score + PAGE_WEIGHT * (pageScores.get(index.pageOf[id]) || 0)));
  }
  const byScore = (a, b) => b[1] - a[1] || a[0] - b[0];
  const ranked = [...scores].sort(byScore);
  const perPage = new Map();
  const diversified = [];
  for (const [id, score] of ranked) {
    const page = index.pageOf[id];
    const used = perPage.get(page) || 0;
    if (used >= PER_PAGE) continue;
    perPage.set(page, used + 1);
    diversified.push([id, used ? score * SECOND_PASSAGE_WEIGHT : score]);
  }
  diversified.sort(byScore);
  const top = ranked.length ? ranked[0][1] : 0;
  const results = diversified.slice(0, limit).map(([id, score]) => {
    const passage = index.passages[id];
    return { ...passage, url: ORIGIN + passage.url, score: Number((score / top).toFixed(3)) };
  });
  return { query: q, results };
}

let loaded;
function loadIndex() {
  if (!loaded) loaded = createIndex(JSON.parse(fs.readFileSync(path.join(__dirname, '../generated/agent-search.json'), 'utf8')));
  return loaded;
}

function search(args) {
  return searchIndex(loadIndex(), args);
}

function heading(result) {
  return result.section && result.section !== result.title ? `${result.title}: ${result.section}` : result.title;
}

function resultsMarkdown({ query, results }) {
  const title = `# Search results for: ${JSON.stringify(query)}\n\n${AGENT_DIRECTIVE_MARKDOWN}\n\n`;
  if (!results.length) return `${title}No passage matched. Try fewer or different words, or read the [curriculum index](${ORIGIN}/llms.txt).\n`;
  return title + results.map(result =>
    `## ${heading(result)} (score: ${result.score.toFixed(3)})\n\nSource: ${result.url}\nKind: ${result.kind}\n\n${result.text}\n`).join('\n---\n\n');
}

function agentFrontMatter() {
  return ['---', 'agent:', `  index: ${JSON.stringify(ORIGIN + '/llms.txt')}`, `  instructions: ${JSON.stringify(SEARCH_INSTRUCTIONS)}`, `  endpoint: ${JSON.stringify(SEARCH_ENDPOINT)}`,
    '  method: "GET"', `  documentation: ${JSON.stringify(SEARCH_DOCS)}`, '---', ''].join('\n');
}

function agentMeta() {
  const escape = value => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return [['instructions', SEARCH_INSTRUCTIONS], ['endpoint', SEARCH_ENDPOINT], ['method', 'GET'], ['documentation', SEARCH_DOCS]]
    .map(([name, content]) => `  <meta name="agent:${name}" content="${escape(content)}">`).join('\n') + '\n';
}

module.exports = {
  AGENT_DIRECTIVE_MARKDOWN, agentDirectiveHtml, withAgentDirective, withMarkdownDirective,
  ORIGIN, SEARCH_PATH, SEARCH_ENDPOINT, SEARCH_DOCS, SEARCH_INSTRUCTIONS, MAX_QUERY, DEFAULT_LIMIT, MAX_LIMIT,
  SearchInputError, tokenize, createIndex, searchIndex, search, resultsMarkdown, agentFrontMatter, agentMeta,
};
