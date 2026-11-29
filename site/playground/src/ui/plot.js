import { h, svg } from './dom.js';

const HEIGHT = 132;
const PAD = 7;
const MAX_DRAWN = 1500;
const MARKER_LIMIT = 48;
const DASHES = ['', '6 3', '1.5 3.5', '8 3 1.5 3'];

export function formatValue(value) {
  if (!Number.isFinite(value)) return String(value);
  const size = Math.abs(value);
  if (size !== 0 && (size < 1e-4 || size >= 1e6)) return value.toExponential(2);
  return String(Number(value.toPrecision(6)));
}

function strideFor(count) {
  return count > MAX_DRAWN ? Math.ceil(count / MAX_DRAWN) : 1;
}

function bounds(item) {
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const segment of item.segments) {
    for (const point of segment.points) {
      if (point.x < xMin) xMin = point.x;
      if (point.x > xMax) xMax = point.x;
      if (point.value < yMin) yMin = point.value;
      if (point.value > yMax) yMax = point.value;
    }
  }
  return { xMin, xMax, yMin, yMax };
}

function createPanel() {
  const key = h('span.pg-chart-key');
  const by = h('span.pg-chart-by');
  const last = h('span.pg-chart-last');
  const legend = h('div.pg-chart-legend', { hidden: true });
  const yMax = h('span.pg-chart-tick');
  const yMin = h('span.pg-chart-tick');
  const xMin = h('span.pg-chart-tick');
  const xMax = h('span.pg-chart-tick');
  const note = h('span.pg-chart-note');
  const art = svg('svg', { class: 'pg-chart-svg', role: 'img', tabindex: '0', preserveAspectRatio: 'none' });
  const element = h('figure.pg-chart', null,
    h('figcaption.pg-chart-head', null, key, by, last),
    legend,
    h('div.pg-chart-body', null, h('div.pg-chart-y', null, yMax, yMin), art),
    h('div.pg-chart-x', null, xMin, note, xMax),
  );
  return { element, key, by, last, legend, yMax, yMin, xMin, xMax, note, art, item: null, scale: null, flat: [], cursor: -1 };
}

export function createPlot() {
  const empty = h('p.pg-prose', { text: 'No repeated numbers yet. The plot draws a value when the program prints it on three lines or more.' });
  const grid = h('div.pg-charts');
  const element = h('div.pg-plot', null, empty, grid);
  const panels = [];
  let width = 0;
  let list = [];

  function axisName(item) {
    return item.stepKey || 'line';
  }

  function describe(panel, point) {
    const item = panel.item;
    const tail = item.segments[item.segments.length - 1];
    const shown = point || tail.points[tail.points.length - 1];
    panel.last.textContent = (point ? axisName(item) + ' ' + formatValue(shown.x) + '  ' : '') + formatValue(shown.value) + item.unit;
  }

  function draw(panel) {
    const item = panel.item;
    const { xMin, xMax, yMin, yMax } = bounds(item);
    const spanX = xMax - xMin || 1;
    const spanY = yMax - yMin || Math.abs(yMax) || 1;
    const low = yMax === yMin ? yMin - spanY / 2 : yMin;
    const inner = Math.max(40, width - PAD * 2);
    const px = x => PAD + ((x - xMin) / spanX) * inner;
    const py = y => PAD + (1 - (y - low) / spanY) * (HEIGHT - PAD * 2);
    panel.scale = { px, py };
    panel.flat = [];

    const nodes = [];
    for (const fraction of [0, 0.5, 1]) {
      const y = PAD + fraction * (HEIGHT - PAD * 2);
      nodes.push(svg('line', { class: 'pg-chart-grid', x1: 0, x2: width, y1: y, y2: y }));
    }
    let stride = 1;
    item.segments.forEach((segment, order) => {
      const step = strideFor(segment.points.length);
      stride = Math.max(stride, step);
      let path = '';
      const count = segment.points.length;
      for (let index = 0; index < count; index += 1) {
        if (index % step && index !== count - 1) continue;
        const point = segment.points[index];
        path += (path ? ' ' : '') + px(point.x).toFixed(1) + ',' + py(point.value).toFixed(1);
        panel.flat.push(point);
      }
      const dash = DASHES[order % DASHES.length];
      if (count > 1) nodes.push(svg('polyline', { class: 'pg-chart-line', points: path, 'stroke-dasharray': dash || 'none' }));
      if (count <= MARKER_LIMIT) {
        for (const point of segment.points) nodes.push(svg('rect', { class: 'pg-chart-dot', x: (px(point.x) - 2).toFixed(1), y: (py(point.value) - 2).toFixed(1), width: 4, height: 4 }));
      }
    });
    const mark = svg('g', { class: 'pg-chart-mark', visibility: 'hidden' },
      svg('line', { y1: 0, y2: HEIGHT }),
      svg('rect', { width: 8, height: 8 }),
    );
    nodes.push(mark);
    panel.mark = mark;
    panel.art.setAttribute('viewBox', '0 0 ' + width + ' ' + HEIGHT);
    panel.art.replaceChildren(...nodes);

    panel.key.textContent = item.key;
    panel.by.textContent = 'by ' + axisName(item);
    panel.yMax.textContent = formatValue(yMax) + item.unit;
    panel.yMin.textContent = yMax === yMin ? '' : formatValue(yMin) + item.unit;
    panel.xMin.textContent = formatValue(xMin);
    panel.xMax.textContent = formatValue(xMax);
    panel.note.textContent = stride > 1 ? '1 of every ' + stride + ' printed values is drawn' : '';
    panel.art.setAttribute('aria-label', item.key + ' by ' + axisName(item) + '. ' + item.count + ' printed values in ' + item.segments.length + (item.segments.length === 1 ? ' run' : ' runs') + '. Arrow keys read the values.');

    const many = item.segments.length > 1;
    panel.legend.hidden = !many;
    if (many) {
      panel.legend.replaceChildren(...item.segments.map((segment, order) => h('span.pg-chart-run', null,
        svg('svg', { class: 'pg-chart-swatch', viewBox: '0 0 26 8', width: 26, height: 8, 'aria-hidden': 'true' },
          svg('line', { class: 'pg-chart-line', x1: 0, x2: 26, y1: 4, y2: 4, 'stroke-dasharray': DASHES[order % DASHES.length] || 'none' })),
        h('span', { text: segment.label || 'run ' + (order + 1) }),
      )));
    }
    panel.cursor = -1;
    describe(panel, null);
  }

  function inspect(panel, index) {
    panel.cursor = index;
    const point = panel.flat[index];
    if (!point) {
      panel.mark.setAttribute('visibility', 'hidden');
      describe(panel, null);
      return;
    }
    const x = panel.scale.px(point.x);
    const y = panel.scale.py(point.value);
    const [rule, dot] = panel.mark.children;
    rule.setAttribute('x1', x);
    rule.setAttribute('x2', x);
    dot.setAttribute('x', x - 4);
    dot.setAttribute('y', y - 4);
    panel.mark.setAttribute('visibility', 'visible');
    describe(panel, point);
  }

  function nearest(panel, event) {
    const box = panel.art.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let best = -1;
    let distance = Infinity;
    panel.flat.forEach((point, index) => {
      const dx = panel.scale.px(point.x) - x;
      const dy = panel.scale.py(point.value) - y;
      const score = dx * dx * 4 + dy * dy;
      if (score < distance) {
        distance = score;
        best = index;
      }
    });
    return best;
  }

  function bind(panel) {
    panel.art.addEventListener('pointermove', event => inspect(panel, nearest(panel, event)));
    panel.art.addEventListener('pointerleave', () => inspect(panel, -1));
    panel.art.addEventListener('blur', () => inspect(panel, -1));
    panel.art.addEventListener('keydown', event => {
      const size = panel.flat.length;
      if (!size) return;
      let next = panel.cursor;
      if (event.key === 'ArrowRight') next = next < 0 ? 0 : Math.min(size - 1, next + 1);
      else if (event.key === 'ArrowLeft') next = next < 0 ? size - 1 : Math.max(0, next - 1);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = size - 1;
      else if (event.key === 'Escape') next = -1;
      else return;
      event.preventDefault();
      inspect(panel, next);
    });
  }

  function render() {
    empty.hidden = list.length > 0;
    grid.hidden = list.length === 0;
    while (panels.length < list.length) {
      const panel = createPanel();
      bind(panel);
      panels.push(panel);
      grid.append(panel.element);
    }
    while (panels.length > list.length) panels.pop().element.remove();
    if (!list.length) return;
    width = Math.max(120, Math.round(panels[0].art.getBoundingClientRect().width));
    list.forEach((item, index) => {
      panels[index].item = item;
      draw(panels[index]);
    });
  }

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    if (!list.length || element.hidden) return;
    const next = Math.round(panels[0].art.getBoundingClientRect().width);
    if (next && next !== width) render();
  }) : null;
  if (observer) observer.observe(element);

  return {
    element,
    update(series) {
      list = series;
      render();
    },
    destroy() {
      if (observer) observer.disconnect();
    },
  };
}
