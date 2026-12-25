const { ORIGIN } = require('./agent-directive');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'template', 'noscript', 'textarea']);
const DROPPED = new Set(['script', 'style', 'template', 'noscript', 'button', 'nav', 'select', 'input', 'textarea', 'dialog', 'iframe', 'canvas', 'video', 'audio', 'head', 'title']);
const BLOCKS = new Set(['address', 'article', 'aside', 'blockquote', 'caption', 'dd', 'details', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'ol', 'p', 'pre', 'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul', 'svg', 'body', 'html', 'legend']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rarr: '→', larr: '←', middot: '·', mdash: '—', ndash: '–', hellip: '…', copy: '©', times: '×', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’' };

function decode(text) {
  return String(text).replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (match, decimal, hex, name) => {
    if (decimal) return String.fromCodePoint(Number(decimal));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return Object.hasOwn(ENTITIES, name) ? ENTITIES[name] : match;
  });
}

function attribute(node, name) {
  const match = new RegExp(`(?:^|\\s)${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+)))?(?=\\s|$)`, 'i').exec(node.attrs);
  if (!match) return null;
  return decode(match[1] ?? match[2] ?? match[3] ?? '');
}

function parse(html) {
  const root = { tag: 'root', attrs: '', children: [] };
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<!doctype[^>]*>|<\/([a-z][a-z0-9-]*)\s*>|<([a-z][a-z0-9-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*)\s*(\/?)>/gi;
  const source = String(html);
  let last = 0;
  let match;
  const top = () => stack[stack.length - 1];
  const text = value => { if (value) top().children.push({ text: value }); };
  while ((match = token.exec(source))) {
    text(source.slice(last, match.index));
    last = token.lastIndex;
    if (match[1]) {
      const tag = match[1].toLowerCase();
      const at = stack.map(node => node.tag).lastIndexOf(tag);
      if (at > 0) stack.length = at;
    } else if (match[2]) {
      const tag = match[2].toLowerCase();
      const node = { tag, attrs: match[3] || '', children: [] };
      top().children.push(node);
      if (RAW.has(tag)) {
        const close = new RegExp(`</${tag}\\s*>`, 'i').exec(source.slice(last));
        const end = close ? last + close.index : source.length;
        node.children.push({ text: source.slice(last, end) });
        last = close ? end + close[0].length : end;
        token.lastIndex = last;
      } else if (!VOID.has(tag) && !match[4]) stack.push(node);
    }
  }
  text(source.slice(last));
  return root;
}

function ignored(node) {
  return DROPPED.has(node.tag) || attribute(node, 'data-markdown-ignore') !== null || attribute(node, 'data-agent-directive') !== null;
}

function rawText(node) {
  if (node.text !== undefined) return decode(node.text);
  if (node.tag === 'br') return '\n';
  return ignored(node) ? '' : node.children.map(rawText).join('');
}

function escapeText(text) {
  return text.replace(/([\\`*_[\]<>|])/g, '\\$1').replace(/&(?=#?\w+;)/g, '&amp;');
}

function codeSpan(text) {
  const value = text.replace(/\s+/g, ' ');
  if (!value.trim()) return '';
  const longest = Math.max(0, ...(value.match(/`+/g) || []).map(run => run.length));
  const fence = '`'.repeat(longest + 1);
  const pad = /^`|`$/.test(value) ? ' ' : '';
  return `${fence}${pad}${value}${pad}${fence}`;
}

function wrap(mark, value) {
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(value);
  return match[2] ? `${match[1]}${mark}${match[2]}${mark}${match[3]}` : value;
}

function svgLabels(node) {
  const labels = [];
  const visit = current => {
    if (current.text !== undefined) return;
    if (['text', 'title', 'desc'].includes(current.tag)) {
      const value = rawText(current).replace(/\s+/g, ' ').trim();
      if (value && !labels.includes(value)) labels.push(value);
      return;
    }
    current.children.forEach(visit);
  };
  visit(node);
  return labels;
}

function createRenderer(base) {
  let inCell = false;
  const absolute = href => {
    try { return new URL(href, base).href; } catch { return href; }
  };

  function inline(node) {
    if (node.text !== undefined) return escapeText(decode(node.text).replace(/\s+/g, ' '));
    if (ignored(node) || node.tag === 'svg' || node.tag === 'wbr') return '';
    if (node.tag === 'br') return '\n';
    if (node.tag === 'img') return escapeText(attribute(node, 'alt') || '');
    if (node.tag === 'code' || node.tag === 'kbd' || node.tag === 'samp') {
      const span = codeSpan(rawText(node));
      return inCell ? span.replace(/\|/g, '\\|') : span;
    }
    const value = node.children.map(child => (child.text === undefined && BLOCKS.has(child.tag) ? ` ${inline(child)} ` : inline(child))).join('');
    if (node.tag === 'a') {
      const href = attribute(node, 'href');
      if (!href || !value.trim() || href.startsWith('javascript:')) return value;
      const target = absolute(href).replace(/[()\s]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
      return value.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, before, label, after) => `${before}[${label}](${target})${after}`);
    }
    if (node.tag === 'strong' || node.tag === 'b') return wrap('**', value);
    if (node.tag === 'em' || node.tag === 'i') return wrap('*', value);
    return value;
  }

  function paragraph(nodes) {
    const value = nodes.map(inline).join('').split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('  \n');
    return value ? [value.replace(/^(#{1,6}\s|[-+]\s|\d+[.)]\s|>)/, '\\$1')] : [];
  }

  function cell(node) {
    inCell = true;
    try {
      return node.children.map(inline).join('').replace(/\s+/g, ' ').trim();
    } finally {
      inCell = false;
    }
  }

  function table(node) {
    const rows = [];
    const visit = current => {
      if (current.text !== undefined || ignored(current)) return;
      if (current.tag === 'tr') rows.push(current.children.filter(child => child.tag === 'td' || child.tag === 'th').map(cell));
      else if (current.tag !== 'table' || current === node) current.children.forEach(visit);
    };
    visit(node);
    const filled = rows.filter(row => row.length);
    if (!filled.length) return [];
    const width = Math.max(...filled.map(row => row.length));
    const line = row => `| ${Array.from({ length: width }, (_, at) => row[at] || '').join(' | ')} |`;
    return [[line(filled[0]), `| ${Array(width).fill('---').join(' | ')} |`, ...filled.slice(1).map(line)].join('\n')];
  }

  function fenced(node, lang) {
    const code = rawText(node).replace(/\n+$/, '').replace(/^\n+/, '');
    if (!code.trim()) return [];
    const longest = Math.max(2, ...(code.match(/`+/g) || []).map(run => run.length));
    const fence = '`'.repeat(longest + 1);
    return [`${fence}${lang || 'text'}\n${code}\n${fence}`];
  }

  function list(node, lang) {
    const ordered = node.tag === 'ol';
    const items = node.children.filter(child => child.tag === 'li' && !ignored(child));
    const lines = items.map((item, at) => {
      const marker = ordered ? `${at + 1}. ` : '- ';
      const body = blocks(item.children, lang).join('\n\n');
      return marker + body.split('\n').map((line, index) => (index && line ? ' '.repeat(marker.length) + line : line)).join('\n');
    }).filter(line => line.trim().length > 2);
    return lines.length ? [lines.join('\n')] : [];
  }

  function block(node, lang) {
    if (ignored(node)) return [];
    const codeLang = attribute(node, 'data-lang') || lang;
    if (/^h[1-6]$/.test(node.tag)) {
      const value = node.children.map(inline).join('').replace(/\s+/g, ' ').trim();
      return value ? [`${'#'.repeat(Number(node.tag[1]))} ${value}`] : [];
    }
    if (node.tag === 'hr') return ['---'];
    if (node.tag === 'pre') return fenced(node, codeLang);
    if (node.tag === 'ul' || node.tag === 'ol') return list(node, codeLang);
    if (node.tag === 'table') return table(node);
    if (node.tag === 'svg') {
      const labels = svgLabels(node);
      return labels.length ? [`Diagram labels: ${labels.map(escapeText).join('; ')}`] : [];
    }
    if (node.tag === 'blockquote') return [blocks(node.children, codeLang).join('\n\n').split('\n').map(line => (line ? `> ${line}` : '>')).join('\n')].filter(value => value.trim() !== '');
    if (node.tag === 'dt' || node.tag === 'summary') return paragraph(node.children).map(value => wrap('**', value));
    return blocks(node.children, codeLang);
  }

  function blocks(nodes, lang) {
    const out = [];
    let run = [];
    const flush = () => { out.push(...paragraph(run)); run = []; };
    for (const node of nodes) {
      if (node.text === undefined && BLOCKS.has(node.tag)) { flush(); out.push(...block(node, lang)); }
      else if (node.text === undefined && ignored(node)) flush();
      else run.push(node);
    }
    flush();
    return out;
  }

  return { blocks };
}

function find(node, tag) {
  if (node.text !== undefined) return null;
  if (node.tag === tag) return node;
  for (const child of node.children) {
    const found = find(child, tag);
    if (found) return found;
  }
  return null;
}

function htmlToMarkdown(html, { base = ORIGIN + '/', container = 'main', keepHeading = false } = {}) {
  const tree = parse(html);
  const scope = (container && find(tree, container)) || tree;
  const heading = find(scope, 'h1');
  const title = heading ? rawText(heading).replace(/\s+/g, ' ').trim() : '';
  if (heading && !keepHeading) heading.attrs += ' data-markdown-ignore';
  const body = createRenderer(base).blocks(scope.children).join('\n\n').trim();
  return { title, body };
}

function documentMarkdown(html, canonical, { title, note = '' } = {}) {
  const page = htmlToMarkdown(html, { base: canonical });
  return [`# ${title || page.title}`, '', `Canonical page: ${canonical}`, ...(note ? ['', note] : []), '', page.body, '', `[Curriculum index](${ORIGIN}/llms.txt)`, ''].join('\n');
}

module.exports = { htmlToMarkdown, documentMarkdown, parse, decode };
