'use strict';

function normalizeWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function plainMarkdown(value) {
  return normalizeWhitespace(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]+/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\\([\\`*_[\]{}()#+\-.!])/g, '$1');
}

function truncateText(value, limit) {
  const text = normalizeWhitespace(value);
  if (!limit || text.length <= limit) return text;
  const clipped = text.slice(0, Math.max(0, limit - 1));
  const boundary = clipped.lastIndexOf(' ');
  return (boundary >= Math.floor(limit * 0.65) ? clipped.slice(0, boundary) : clipped).trimEnd() + '…';
}

function wordCount(value) {
  const text = normalizeWhitespace(value);
  return text ? text.split(' ').length : 0;
}

function truncateWords(value, limit) {
  const words = normalizeWhitespace(value).split(' ').filter(Boolean);
  if (!limit || words.length <= limit) return words.join(' ');
  return words.slice(0, limit).join(' ') + '…';
}

function seoTitleFor(title) {
  const brandedTitle = `${title} | AI Engineering from Scratch`;
  return brandedTitle.length <= 60 ? brandedTitle : truncateText(title, 60);
}

function descriptionFromParts(title, parts) {
  const uniqueParts = [];
  for (const value of parts) {
    const text = normalizeWhitespace(value);
    if (text && !uniqueParts.includes(text)) uniqueParts.push(text);
  }
  let body = '';
  for (const part of uniqueParts) {
    body = normalizeWhitespace(`${body} ${part}`);
    const candidate = body.toLowerCase().startsWith(title.toLowerCase()) ? body : `${title}: ${body}`;
    if (candidate.length >= 125) break;
  }
  const source = body
    ? (body.toLowerCase().startsWith(title.toLowerCase()) ? body : `${title}: ${body}`)
    : title;
  return { description: truncateText(source, 160), descriptionSourceLength: source.length };
}

function outsideFences(markdown) {
  const kept = [];
  let fence = '';
  for (const line of String(markdown || '').split(/\r?\n/)) {
    const mark = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!fence && mark) fence = mark[1];
    else if (fence && mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = '';
    else if (!fence) kept.push(line);
  }
  return kept;
}

function plainObjective(value) {
  const codes = [];
  const text = String(value).replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`);
  return plainMarkdown(text).replace(/\u0000(\d+)\u0000/g, (_, index) => codes[Number(index)]);
}

function duration(value) {
  const parts = /^~?\s*(?:(\d{1,3})\s*(?:h|hours?))?\s*(?:(\d{1,4})\s*(?:min|minutes?))?(?:\s+(?!to\b|or\b|and\b)[a-z][^\d]*)?$/i.exec(normalizeWhitespace(value));
  if (!parts || (!parts[1] && !parts[2])) return '';
  return `PT${parts[1] ? Number(parts[1]) + 'H' : ''}${parts[2] ? Number(parts[2]) + 'M' : ''}`;
}

function lessonFacts(markdown) {
  const facts = {};
  const lines = outsideFences(markdown);
  const field = name => (lines.map(line => new RegExp(`^\\*\\*${name}:\\*\\*\\s*(.+)$`, 'i').exec(line)).find(Boolean) || [])[1] || '';
  const type = truncateText(plainMarkdown(field('Type')), 60);
  if (type) facts.learningResourceType = type;
  const timeRequired = duration(field('Time'));
  if (timeRequired) facts.timeRequired = timeRequired;
  const start = lines.findIndex(line => /^##\s+Learning Objectives\s*$/i.test(line));
  if (start >= 0) {
    const teaches = [];
    for (const line of lines.slice(start + 1)) {
      if (/^#{1,6}\s/.test(line) || teaches.length === 8) break;
      const item = /^(?:[-*+]|\d+[.)])\s+(.+)$/.exec(line);
      if (!item) continue;
      const text = truncateText(plainObjective(item[1]), 200);
      if (text) teaches.push(text);
    }
    if (teaches.length) facts.teaches = teaches;
  }
  return facts;
}

function lessonDocumentSeo(markdown, fallbackTitle) {
  const lines = String(markdown || '').split(/\r?\n/);
  let title = normalizeWhitespace(fallbackTitle);
  let headed = false;
  let summary = '';
  let inFence = false;
  let paragraph = [];
  const paragraphs = [];

  function flushParagraph() {
    const text = plainMarkdown(paragraph.join(' '));
    if (text) paragraphs.push(text);
    paragraph = [];
  }

  for (const raw of lines) {
    const line = raw.trim();
    if (/^```/.test(line)) {
      flushParagraph();
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line) {
      flushParagraph();
      continue;
    }
    if (line.startsWith('# ')) {
      if (!headed) title = plainMarkdown(line.slice(2)) || title;
      headed = true;
      flushParagraph();
      continue;
    }
    if (line.startsWith('>')) {
      if (!summary) summary = plainMarkdown(line.replace(/^>\s*/, ''));
      flushParagraph();
      continue;
    }
    const listItem = line.match(/^(?:[-*+]\s|\d+[.)]\s)(.+)$/);
    if (listItem) {
      const item = plainMarkdown(listItem[1]).replace(/^\[[ xX]\]\s*/, '');
      if (item) paragraph.push(/[.!?]$/.test(item) ? item : item + '.');
      continue;
    }
    if (/^#{2,6}\s/.test(line) ||
        /^\*\*(Type|Languages|Prerequisites|Time):\*\*/i.test(line) ||
        /^\|/.test(line) ||
        /^(?:---+|===+)$/.test(line)) {
      flushParagraph();
      continue;
    }
    paragraph.push(line);
  }
  flushParagraph();

  const proseParts = [summary].concat(paragraphs).filter(Boolean);
  const excerptSource = proseParts.join(' ') || title;
  const excerpt = truncateWords(excerptSource, 220);
  const { description, descriptionSourceLength } = descriptionFromParts(title, proseParts);
  return {
    title,
    seoTitle: seoTitleFor(title),
    description,
    excerpt,
    sourceWordCount: wordCount(excerptSource),
    descriptionSourceLength,
    ...lessonFacts(markdown),
  };
}

module.exports = {
  normalizeWhitespace,
  plainMarkdown,
  truncateText,
  wordCount,
  truncateWords,
  seoTitleFor,
  descriptionFromParts,
  lessonFacts,
  lessonDocumentSeo,
};
