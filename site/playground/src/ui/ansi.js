const CONTROL = /[\x1b\r\n\b]/g;
const CSI = /^\x1b\[([0-9;?]*)([@-~])/;
const OTHER_ESCAPE = /^\x1b(?:\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\^_])/;
const MAX_LINE = 4000;

export const BOLD = 32;
export const DIM = 64;
export const STDERR = 128;
export const ECHO = 256;
const COLOR = 31;
const STREAM_FLAGS = { stderr: STDERR, echo: ECHO };

export function styleColor(style) {
  return style & COLOR;
}

function applySgr(style, params) {
  const codes = params === '' ? [0] : params.split(';').map(Number);
  let next = style;
  for (let index = 0; index < codes.length; index += 1) {
    const code = codes[index];
    if (code === 0) next = 0;
    else if (code === 1) next |= BOLD;
    else if (code === 2) next |= DIM;
    else if (code === 22) next &= ~(BOLD | DIM);
    else if (code >= 30 && code <= 37) next = (next & ~COLOR) | (code - 29);
    else if (code >= 90 && code <= 97) next = (next & ~COLOR) | (code - 81);
    else if (code === 39) next &= ~COLOR;
    else if (code === 38 || code === 48) {
      const mode = codes[index + 1];
      if (mode === 5) {
        const value = codes[index + 2];
        if (code === 38 && value >= 0 && value < 16) next = (next & ~COLOR) | (value + 1);
        index += 2;
      } else if (mode === 2) index += 4;
    }
  }
  return next;
}

function createLine() {
  return { runs: [], length: 0, cells: null, soft: false };
}

function toCells(line) {
  if (line.cells) return line.cells;
  const chars = [];
  const styles = [];
  for (const [text, style] of line.runs) {
    for (const char of text) {
      chars.push(char);
      styles.push(style);
    }
  }
  line.cells = { chars, styles };
  return line.cells;
}

function sealRuns(line) {
  if (!line.cells) return;
  const { chars, styles } = line.cells;
  const runs = [];
  let start = 0;
  for (let index = 1; index <= chars.length; index += 1) {
    if (index === chars.length || styles[index] !== styles[start]) {
      if (index > start) runs.push([chars.slice(start, index).join(''), styles[start]]);
      start = index;
    }
  }
  line.runs = runs;
  line.length = chars.length;
  line.cells = null;
}

export function lineText(line) {
  if (line.cells) return line.cells.chars.join('');
  let text = '';
  for (const run of line.runs) text += run[0];
  return text;
}

export function lineRuns(line) {
  if (!line.cells) return line.runs;
  const copy = { runs: [], length: 0, cells: { chars: line.cells.chars.slice(), styles: line.cells.styles.slice() }, soft: false };
  sealRuns(copy);
  return copy.runs;
}

export function createAnsiLog() {
  const lines = [];
  let current = null;
  let cursor = 0;
  let style = 0;
  let carry = '';
  let revision = 0;

  function open() {
    if (!current) {
      current = createLine();
      cursor = 0;
    }
    return current;
  }

  function close(soft) {
    const line = open();
    sealRuns(line);
    line.soft = soft;
    lines.push(line);
    current = null;
    cursor = 0;
  }

  function put(text, stream) {
    if (!text) return;
    const active = style | stream;
    let rest = text;
    while (rest) {
      const line = open();
      if (cursor === line.length && !line.cells) {
        const room = MAX_LINE - line.length;
        const part = rest.length > room ? rest.slice(0, room) : rest;
        const tail = line.runs[line.runs.length - 1];
        if (tail && tail[1] === active) tail[0] += part;
        else line.runs.push([part, active]);
        line.length += part.length;
        cursor = line.length;
        rest = rest.slice(part.length);
      } else {
        const cells = toCells(line);
        let used = 0;
        for (const char of rest) {
          if (cursor >= MAX_LINE) break;
          cells.chars[cursor] = char;
          cells.styles[cursor] = active;
          cursor += 1;
          used += char.length;
        }
        line.length = cells.chars.length;
        rest = rest.slice(used);
      }
      if (rest) close(true);
    }
  }

  function erase(mode) {
    if (!current) return;
    const cells = toCells(current);
    if (mode === 2) {
      cells.chars.length = 0;
      cells.styles.length = 0;
      cursor = 0;
    } else if (mode === 1) {
      for (let index = 0; index < cursor && index < cells.chars.length; index += 1) cells.chars[index] = ' ';
    } else {
      cells.chars.length = Math.min(cells.chars.length, cursor);
      cells.styles.length = cells.chars.length;
    }
    current.length = cells.chars.length;
  }

  function escape(text, index) {
    const rest = text.slice(index, index + 64);
    const csi = CSI.exec(rest);
    if (csi) {
      if (csi[2] === 'm') style = applySgr(style, csi[1]);
      else if (csi[2] === 'K') erase(Number(csi[1] || 0));
      return csi[0].length;
    }
    const other = OTHER_ESCAPE.exec(rest);
    if (other) return other[0].length;
    if (text.length - index < 64) return -1;
    return 1;
  }

  function write(stream, chunk) {
    const flag = STREAM_FLAGS[stream] || 0;
    const text = carry + chunk;
    carry = '';
    if (!text) return;
    revision += 1;
    let position = 0;
    CONTROL.lastIndex = 0;
    let match;
    while ((match = CONTROL.exec(text))) {
      const index = match.index;
      if (index > position) put(text.slice(position, index), flag);
      const char = match[0];
      if (char === '\n') {
        close(false);
        position = index + 1;
      } else if (char === '\r') {
        if (current) cursor = 0;
        position = index + 1;
      } else if (char === '\b') {
        if (cursor > 0) cursor -= 1;
        position = index + 1;
      } else {
        const consumed = escape(text, index);
        if (consumed < 0) {
          carry = text.slice(index);
          return;
        }
        position = index + consumed;
        CONTROL.lastIndex = position;
      }
    }
    if (position < text.length) put(text.slice(position), flag);
  }

  return {
    lines,
    write,
    get current() {
      return current;
    },
    get revision() {
      return revision;
    },
    seal() {
      if (!current) return;
      if (current.length) close(true);
      else current = null;
      revision += 1;
    },
    clear() {
      lines.length = 0;
      current = null;
      cursor = 0;
      style = 0;
      carry = '';
      revision += 1;
    },
    text() {
      let out = '';
      for (const line of lines) out += lineText(line) + (line.soft ? '' : '\n');
      if (current) out += lineText(current);
      return out;
    },
  };
}
