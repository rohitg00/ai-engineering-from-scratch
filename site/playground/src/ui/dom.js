const SVG = 'http://www.w3.org/2000/svg';

export function h(spec, props, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  if (props) {
    for (const [name, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
      else if (name === 'text') node.textContent = value;
      else if (name === 'hidden') node.hidden = Boolean(value);
      else node.setAttribute(name, value === true ? '' : value);
    }
  }
  append(node, children);
  return node;
}

export function append(node, children) {
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child);
  }
  return node;
}

export function svg(tag, attributes, ...children) {
  const node = document.createElementNS(SVG, tag);
  if (attributes) for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  append(node, children);
  return node;
}

const ICONS = {
  play: ['fill', 'M4.5 2.5v11l9-5.5z'],
  stop: ['fill', 'M3.5 3.5h9v9h-9z'],
  copy: ['stroke', 'M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3'],
  clear: ['stroke', 'M2.5 2.5h11v11h-11zM2.5 13.5l11-11'],
  wrap: ['stroke', 'M2.5 3.5h11M2.5 8h11v4.5h-6M9.5 10.5l-2 2 2 2M2.5 12.5h2.5'],
  check: ['stroke', 'M2.5 8.5l3.5 3.5 7.5-8'],
  back: ['stroke', 'M7 3.5L2.5 8 7 12.5M2.5 8h11'],
  down: ['stroke', 'M3.5 7L8 11.5 12.5 7M8 11.5v-9'],
  out: ['stroke', 'M6.5 3.5h-3v9h9v-3M9 3.5h3.5V7M12.5 3.5L7.5 8.5'],
};

export function icon(name) {
  const [mode, path] = ICONS[name];
  const node = svg('svg', { class: 'pg-icon', viewBox: '0 0 16 16', width: '16', height: '16', 'aria-hidden': 'true', focusable: 'false' });
  const shape = svg('path', { d: path });
  if (mode === 'fill') shape.setAttribute('fill', 'currentColor');
  else {
    shape.setAttribute('fill', 'none');
    shape.setAttribute('stroke', 'currentColor');
    shape.setAttribute('stroke-width', '1.5');
    shape.setAttribute('stroke-linecap', 'square');
    shape.setAttribute('stroke-linejoin', 'miter');
  }
  node.append(shape);
  return node;
}

export function isMac() {
  const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  return /mac|iphone|ipad/i.test(platform);
}

export function prefersReducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    const area = h('textarea', { 'aria-hidden': 'true', tabindex: '-1', style: 'position:fixed;top:0;left:0;opacity:0' });
    area.value = text;
    document.body.append(area);
    area.select();
    let done = false;
    try {
      done = document.execCommand('copy');
    } catch (_) {
      done = false;
    }
    area.remove();
    return done;
  }
}

let serial = 0;

export function uid(prefix) {
  serial += 1;
  return 'pg-' + prefix + '-' + serial;
}
