const FRAME = /File "([^"\n]+)", line (\d+)/g;
const LOCATION = /(^|[\s(])((?:[\w.@-]+\/)*[\w.@-]+\.py):(\d+)(?=[:\s),]|$)/g;

export function resolveFile(path, files) {
  if (!path || !files || !files.length) return '';
  const clean = path.replace(/\\/g, '/').replace(/^\.\//, '');
  if (files.includes(clean)) return clean;
  const marker = clean.lastIndexOf('/code/');
  if (marker >= 0) {
    const inner = clean.slice(marker + 6);
    if (files.includes(inner)) return inner;
  }
  if (clean.startsWith('/')) {
    const base = clean.slice(clean.lastIndexOf('/') + 1);
    if (files.includes(base)) return base;
  }
  return '';
}

export function findLinks(text, files) {
  const links = [];
  if (!text || text.indexOf('.py') < 0 && text.indexOf('File "') < 0) return links;
  FRAME.lastIndex = 0;
  let match;
  while ((match = FRAME.exec(text))) {
    const file = resolveFile(match[1], files);
    const line = Number(match[2]);
    if (file && line > 0) links.push({ start: match.index, end: match.index + match[0].length, file, line });
  }
  LOCATION.lastIndex = 0;
  while ((match = LOCATION.exec(text))) {
    const file = resolveFile(match[2], files);
    const line = Number(match[3]);
    const start = match.index + match[1].length;
    const end = match.index + match[0].length;
    if (!file || line <= 0) continue;
    if (links.some(link => start < link.end && end > link.start)) continue;
    links.push({ start, end, file, line });
  }
  return links.sort((a, b) => a.start - b.start);
}
