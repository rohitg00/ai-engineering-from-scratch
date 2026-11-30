import { BOLD, DIM, ECHO, STDERR, createAnsiLog, lineRuns, lineText, styleColor } from './ansi.js';
import { h, icon } from './dom.js';
import { createFigure, createFigureNames, createViewer, isImageUrl } from './figures.js';
import { findLinks } from './traceback.js';

const TAIL = 3000;
const SLACK = 600;
const HARD = 12000;
const PAGE = 2000;
const FEED = 6000;
const NEAR_END = 32;
const MAX_FIGURES = 30;

const classNames = new Map();

function classFor(style) {
  let name = classNames.get(style);
  if (name === undefined) {
    const parts = [];
    const color = styleColor(style);
    if (color) parts.push('pg-c' + color);
    if (style & BOLD) parts.push('pg-b');
    if (style & DIM) parts.push('pg-d');
    if (style & STDERR) parts.push('pg-e');
    if (style & ECHO) parts.push('pg-p');
    name = parts.join(' ');
    classNames.set(style, name);
  }
  return name;
}

function piece(text, style) {
  if (!style) return document.createTextNode(text);
  const node = document.createElement('span');
  node.className = classFor(style);
  node.textContent = text;
  return node;
}

function fill(node, runs, links) {
  if (!links || !links.length) {
    for (const [text, style] of runs) node.append(piece(text, style));
    return;
  }
  let offset = 0;
  let index = 0;
  let anchor = null;
  for (const [text, style] of runs) {
    let position = 0;
    while (position < text.length) {
      const link = links[index];
      const absolute = offset + position;
      const left = text.length - position;
      if (!link || absolute + left <= link.start) {
        node.append(piece(text.slice(position), style));
        position = text.length;
      } else if (absolute < link.start) {
        const cut = link.start - absolute;
        node.append(piece(text.slice(position, position + cut), style));
        position += cut;
      } else {
        if (!anchor) {
          anchor = h('a.pg-tlink', { href: '#' + link.file + ':' + link.line, 'data-file': link.file, 'data-line': String(link.line) });
          node.append(anchor);
        }
        const cut = Math.max(1, Math.min(left, link.end - absolute));
        anchor.append(piece(text.slice(position, position + cut), style));
        position += cut;
        if (absolute + cut >= link.end) {
          index += 1;
          anchor = null;
        }
      }
    }
    offset += text.length;
  }
}

export function createConsole({ files, onOpen, onLine }) {
  const log = createAnsiLog();
  const note = h('div.pg-note');
  const earlier = h('button.pg-earlier', { type: 'button', hidden: true });
  const lines = h('div.pg-lines');
  const end = h('div.pg-end');
  const scroller = h('div.pg-log', { tabindex: '0', role: 'region', 'aria-label': 'Program output' }, note, earlier, lines, end);
  const latest = h('button.pg-latest', { type: 'button', hidden: true }, icon('down'), h('span', { text: 'Latest' }));
  const element = h('div.pg-logwrap', null, scroller, latest);

  const figuresAt = new Map();
  const names = createFigureNames();
  const kept = [];
  let figureCount = 0;
  let viewer = null;
  let first = 0;
  let rendered = 0;
  let fed = 0;
  let openNode = null;
  let openRevision = -1;
  let following = true;
  let frame = 0;

  function renderLine(line) {
    const node = document.createElement('div');
    node.className = 'pg-line';
    const head = line.runs[0];
    const linked = files.length && head && !(head[1] & ECHO) ? findLinks(lineText(line), files) : null;
    fill(node, line.runs, linked);
    return node;
  }

  function renderRange(from, to) {
    const fragment = document.createDocumentFragment();
    for (let index = from; index < to; index += 1) {
      placeFigures(fragment, index);
      fragment.append(renderLine(log.lines[index]));
    }
    placeFigures(fragment, to);
    return fragment;
  }

  function placeFigures(target, index) {
    const list = figuresAt.get(index);
    if (list) for (const figure of list) target.append(figure.view.element);
  }

  function feed(limit) {
    if (!onLine) {
      fed = log.lines.length;
      return;
    }
    const stop = Math.min(log.lines.length, fed + limit);
    for (; fed < stop; fed += 1) {
      const line = log.lines[fed];
      const head = line.runs[0];
      if (!head || !(head[1] & (STDERR | ECHO))) onLine(lineText(line));
    }
  }

  function trim() {
    const extra = rendered - first - TAIL;
    if (extra <= SLACK) return;
    let node = lines.firstChild;
    let count = 0;
    while (count < extra) {
      if (node.nodeName !== 'FIGURE') count += 1;
      node = node.nextSibling;
    }
    const range = document.createRange();
    range.setStartBefore(lines.firstChild);
    range.setEndBefore(node);
    range.deleteContents();
    first += extra;
  }

  function keepEnd() {
    if (following) scroller.scrollTop = scroller.scrollHeight;
  }

  function updateEarlier() {
    earlier.hidden = first === 0;
    if (first > 0) earlier.textContent = 'Show ' + Math.min(PAGE, first).toLocaleString('en-US') + ' earlier lines';
  }

  function sync(feedLimit) {
    feed(feedLimit);
    const total = log.lines.length;
    const paused = !following && rendered - first >= HARD;
    if (!paused && rendered < total) {
      let from = rendered;
      if (following && total - rendered > TAIL) {
        from = total - TAIL;
        lines.textContent = '';
        openNode = null;
        first = from;
      }
      const end = following ? total : Math.min(total, first + HARD);
      lines.insertBefore(renderRange(from, end), openNode);
      rendered = end;
      if (following) trim();
    }
    const current = paused || rendered < total ? null : log.current;
    if (current) {
      if (!openNode) {
        openNode = h('div.pg-line');
        lines.append(openNode);
        openRevision = -1;
      }
      if (openRevision !== log.revision) {
        openNode.textContent = '';
        fill(openNode, lineRuns(current), null);
        openRevision = log.revision;
      }
    } else if (openNode) {
      openNode.remove();
      openNode = null;
    }
    note.hidden = total > 0 || Boolean(log.current) || figureCount > 0;
    updateEarlier();
    if (following) scroller.scrollTop = scroller.scrollHeight;
    else if (rendered < total || paused) latest.hidden = false;
  }

  function flush() {
    frame = 0;
    const before = rendered;
    sync(FEED);
    if (!following && rendered > before) latest.hidden = false;
    if (fed < log.lines.length) schedule();
  }

  function settle() {
    if (frame) cancelAnimationFrame(frame);
    flush();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(flush);
  }

  function follow() {
    following = true;
    latest.hidden = true;
    sync(FEED);
    if (fed < log.lines.length) schedule();
  }

  function openViewer(figure) {
    if (!viewer) viewer = createViewer(element);
    viewer.open(figure);
  }

  scroller.addEventListener('scroll', () => {
    const atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < NEAR_END;
    if (atEnd === following) return;
    following = atEnd;
    if (following) follow();
  }, { passive: true });

  scroller.addEventListener('click', event => {
    const anchor = event.target.closest && event.target.closest('a.pg-tlink');
    if (!anchor) return;
    event.preventDefault();
    onOpen(anchor.dataset.file, Number(anchor.dataset.line));
  });

  earlier.addEventListener('click', () => {
    const from = Math.max(0, first - PAGE);
    const height = scroller.scrollHeight;
    lines.prepend(renderRange(from, first));
    first = from;
    following = false;
    updateEarlier();
    scroller.scrollTop += scroller.scrollHeight - height;
    if (first === 0) scroller.focus();
  });

  latest.addEventListener('click', () => {
    follow();
    scroller.focus();
  });

  return {
    element,
    write(stream, text) {
      log.write(stream, text);
      schedule();
    },
    addFigure(figure) {
      if (!figure || !isImageUrl(figure.dataUrl)) return;
      log.seal();
      settle();
      figureCount += 1;
      const at = log.lines.length;
      const name = names.next(figure.name);
      const entry = { name, view: createFigure({ dataUrl: figure.dataUrl, name }, { onOpen: openViewer, onLoad: keepEnd }) };
      if (!figuresAt.has(at)) figuresAt.set(at, []);
      figuresAt.get(at).push(entry);
      kept.push(entry);
      if (kept.length > MAX_FIGURES) {
        const old = kept.shift();
        old.view.release(old.name + ' was removed. The console keeps the newest ' + MAX_FIGURES + ' figures.');
      }
      if (rendered === at) lines.insertBefore(entry.view.element, openNode);
      note.hidden = true;
      keepEnd();
      if (!following) latest.hidden = false;
    },
    settle,
    clear() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (viewer) viewer.close();
      log.clear();
      lines.textContent = '';
      end.textContent = '';
      figuresAt.clear();
      kept.length = 0;
      names.reset();
      figureCount = 0;
      first = 0;
      rendered = 0;
      fed = 0;
      openNode = null;
      following = true;
      latest.hidden = true;
      earlier.hidden = true;
      note.hidden = false;
      scroller.scrollTop = 0;
    },
    setNote(...nodes) {
      note.replaceChildren(...nodes);
    },
    setEnd(...nodes) {
      end.replaceChildren(...nodes);
      keepEnd();
    },
    setWrap(on) {
      scroller.dataset.wrap = on ? 'on' : 'off';
    },
    text() {
      return log.text();
    },
    get lineCount() {
      return log.lines.length + (log.current ? 1 : 0);
    },
    get figureCount() {
      return figureCount;
    },
    destroy() {
      if (frame) cancelAnimationFrame(frame);
      if (viewer) viewer.destroy();
    },
  };
}
