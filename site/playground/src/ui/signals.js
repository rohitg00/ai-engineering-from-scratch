const NUMBER = /[-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g;
const NUMERIC_TOKEN = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?%?$/;
const RULE_LINE = /^[\s\-=_|+.:*#~─-╿]+$/;
const WORD_KEY = /^[A-Za-z_][\w.()\/@-]*$/;
const FIELD_BREAK = /[|,;\t]|\s{2,}|\s[-–—]\s/;
const STEP_KEYS = new Set(['epoch', 'step', 'iter', 'iteration', 'episode', 'ep', 'batch', 'round', 'generation', 'gen', 'update', 'trial', 't']);
const LABEL_REACH = 4;
const TRACKED = 64;

function isWordChar(char) {
  return char !== undefined && /[\w.]/.test(char);
}

function explicitKey(gap) {
  const fields = gap.split(FIELD_BREAK);
  const key = fields[fields.length - 1].replace(/^[\s:([{<>*#]+/, '').trim();
  if (!key || key.length > 40 || !/[A-Za-z]/.test(key)) return '';
  if (/[.!?]\s/.test(key) || key.split(/\s+/).length > 4) return '';
  if (key.split('(').length !== key.split(')').length) return '';
  return key;
}

function spacedKey(gap) {
  const words = gap.trim().split(/\s+/);
  const key = words[words.length - 1].replace(/^[([{:,;|]+/, '');
  return WORD_KEY.test(key) ? key : '';
}

export function parsePairs(line) {
  const pairs = [];
  let previousEnd = 0;
  NUMBER.lastIndex = 0;
  let match;
  while ((match = NUMBER.exec(line))) {
    const start = match.index;
    let end = start + match[0].length;
    if (isWordChar(line[start - 1])) continue;
    let unit = '';
    if (line[end] === '%') {
      unit = '%';
      end += 1;
    }
    let total = null;
    const ratio = /^\/(\d+)(?![\w.])/.exec(line.slice(end, end + 12));
    if (ratio) {
      total = Number(ratio[1]);
      end += ratio[0].length;
    } else if (/\w/.test(line[end] || '')) {
      NUMBER.lastIndex = end;
      previousEnd = end;
      continue;
    }
    const gap = line.slice(previousEnd, start);
    const explicit = /[:=]\s*$/.exec(gap);
    let key = '';
    if (explicit) key = explicitKey(gap.slice(0, explicit.index));
    else if (/\s$/.test(gap)) key = spacedKey(gap);
    if (key) pairs.push({ key, value: Number(match[0]), text: match[0], unit, total });
    previousEnd = end;
    NUMBER.lastIndex = end;
  }
  return pairs;
}

function isStepKey(key) {
  return STEP_KEYS.has(key.toLowerCase());
}

function isStep(pair) {
  return isStepKey(pair.key) && !pair.unit && Number.isInteger(pair.value) && pair.value >= 0;
}

function headerKeys(line) {
  const tokens = line.trim().split(/\s+/);
  if (tokens.length < 2 || tokens.length > 12) return null;
  for (const token of tokens) {
    if (!/[A-Za-z]/.test(token) || NUMERIC_TOKEN.test(token) || /[:=,.!?]$/.test(token) || token.includes('=')) return null;
  }
  return tokens;
}

function numericRow(line, width) {
  const tokens = line.trim().split(/\s+/);
  if (tokens.length !== width) return null;
  return tokens.every(token => NUMERIC_TOKEN.test(token)) ? tokens : null;
}

function isSignal(item) {
  if (!item.segments.some(segment => segment.points.length >= 3)) return false;
  if (item.stepKey) return true;
  const first = item.segments[0].points[0].value;
  return item.segments.some(segment => segment.points.some(point => point.value !== first));
}

export function createSignals({ maxSeries = 8, maxLineLength = 400 } = {}) {
  const series = new Map();
  let lineNumber = 0;
  let version = 0;
  let lastText = null;
  let pending = null;
  let table = null;

  function labelNear() {
    return lastText && lineNumber - lastText.line <= LABEL_REACH ? lastText.text : '';
  }

  function add(shape, key, unit, step, stepKey, text, label, forceSegment) {
    const id = key + '\u0000' + shape;
    let item = series.get(id);
    if (!item) {
      if (series.size >= TRACKED) return;
      item = { key, unit, stepKey: step === null ? '' : stepKey, count: 0, segments: [] };
      series.set(id, item);
    }
    let segment = item.segments[item.segments.length - 1];
    const tail = segment && segment.points[segment.points.length - 1];
    const reset = step !== null && tail && step <= tail.x;
    if (!segment || forceSegment || reset) {
      segment = { label, points: [] };
      item.segments.push(segment);
    }
    segment.points.push({ x: step === null ? lineNumber : step, value: Number(text), text });
    item.count += 1;
    version += 1;
  }

  function pushPairs(line) {
    const pairs = parsePairs(line);
    if (!pairs.length) return false;
    const stepPair = pairs.find(isStep) || null;
    const shape = pairs.map(pair => pair.key).join('|');
    const seen = new Set();
    for (const pair of pairs) {
      if (pair === stepPair || seen.has(pair.key)) continue;
      seen.add(pair.key);
      add(shape, pair.key, pair.unit, stepPair ? stepPair.value : null, stepPair ? stepPair.key : '', pair.text, labelNear(), false);
    }
    return true;
  }

  function pushRow(values) {
    const { keys, stepIndex, shape } = table;
    const stepValue = stepIndex >= 0 ? Number(values[stepIndex]) : NaN;
    const step = Number.isInteger(stepValue) && stepValue >= 0 ? stepValue : null;
    for (let index = 0; index < keys.length; index += 1) {
      if (index === stepIndex) continue;
      const raw = values[index];
      const unit = raw.endsWith('%') ? '%' : '';
      add(shape, keys[index], unit, step, stepIndex >= 0 ? keys[stepIndex] : '', unit ? raw.slice(0, -1) : raw, table.label, table.rows === 0);
    }
    table.rows += 1;
  }

  function push(text) {
    lineNumber += 1;
    if (text.length > maxLineLength) {
      table = null;
      pending = null;
      return;
    }
    const blank = !text.trim();
    const rule = !blank && RULE_LINE.test(text);
    if (table) {
      if (rule) return;
      const values = blank ? null : numericRow(text, table.keys.length);
      if (values) {
        pushRow(values);
        return;
      }
      table = null;
    }
    if (blank) {
      pending = null;
      return;
    }
    if (rule) return;
    if (pending) {
      const values = numericRow(text, pending.keys.length);
      if (values) {
        const keys = pending.keys;
        table = { keys, stepIndex: keys.findIndex(isStepKey), shape: 'table:' + keys.join('|'), label: pending.label, rows: 0 };
        pending = null;
        pushRow(values);
        return;
      }
      pending = null;
    }
    const keys = headerKeys(text);
    const title = { text: text.trim().slice(0, 48), line: lineNumber };
    if (keys) {
      pending = { keys, label: labelNear() };
      lastText = title;
      return;
    }
    if (!pushPairs(text)) lastText = title;
  }

  return {
    push,
    get version() {
      return version;
    },
    series() {
      return Array.from(series.values()).filter(isSignal).slice(0, maxSeries);
    },
    reset() {
      series.clear();
      lineNumber = 0;
      lastText = null;
      pending = null;
      table = null;
      version += 1;
    },
  };
}
