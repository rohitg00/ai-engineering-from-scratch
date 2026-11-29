import { h } from './dom.js';

export function createTabs({ label, className, onSelect }) {
  const line = h('span.pg-tabs-line', { 'aria-hidden': 'true' });
  const element = h('div.pg-tabs.' + className, { role: 'tablist', 'aria-label': label }, line);
  const items = new Map();
  let selected = '';

  function visibleIds() {
    return Array.from(items).filter(([, item]) => !item.button.hidden).map(([id]) => id);
  }

  function place(instant) {
    const item = items.get(selected);
    if (!item || item.button.hidden || !item.button.offsetWidth) {
      line.style.opacity = '0';
      return;
    }
    if (instant) line.style.transition = 'none';
    line.style.opacity = '1';
    line.style.transform = 'translateX(' + item.button.offsetLeft + 'px) scaleX(' + item.button.offsetWidth + ')';
    if (instant) {
      line.getBoundingClientRect();
      line.style.transition = '';
    }
  }

  function select(id, { instant = false, focus = false } = {}) {
    if (!items.has(id)) return;
    selected = id;
    for (const [key, item] of items) {
      const on = key === id;
      item.button.setAttribute('aria-selected', on ? 'true' : 'false');
      item.button.tabIndex = on ? 0 : -1;
    }
    const button = items.get(id).button;
    if (focus) button.focus();
    if (element.scrollWidth > element.clientWidth) button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    place(instant);
  }

  element.addEventListener('keydown', event => {
    const ids = visibleIds();
    const index = ids.indexOf(selected);
    let next = -1;
    if (event.key === 'ArrowRight') next = (index + 1) % ids.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + ids.length) % ids.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = ids.length - 1;
    if (next < 0 || ids[next] === selected) return;
    event.preventDefault();
    select(ids[next], { instant: true, focus: true });
    onSelect(ids[next], { keyboard: true });
  });

  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place(true)) : null;
  if (observer) observer.observe(element);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => place(true));

  return {
    element,
    get selected() {
      return selected;
    },
    add(id, { text, tabId, controls, title }) {
      const name = h('span.pg-tab-name', { text });
      const mark = h('span.pg-tab-mark', { hidden: true, 'aria-hidden': 'true' });
      const button = h('button.pg-tab', { type: 'button', role: 'tab', id: tabId, 'aria-controls': controls, 'aria-selected': 'false', tabindex: '-1', title }, name, mark);
      button.addEventListener('click', () => {
        if (id === selected) return;
        select(id);
        onSelect(id, { keyboard: false });
      });
      items.set(id, { button, name, mark, text });
      element.insertBefore(button, line);
      return button;
    },
    show(id, visible) {
      const item = items.get(id);
      if (!item || item.button.hidden === !visible) return;
      item.button.hidden = !visible;
      place(true);
    },
    isShown(id) {
      const item = items.get(id);
      return Boolean(item) && !item.button.hidden;
    },
    mark(id, on, description) {
      const item = items.get(id);
      if (!item) return;
      item.mark.hidden = !on;
      if (on && description) item.button.setAttribute('aria-label', item.text + ', ' + description);
      else item.button.removeAttribute('aria-label');
      place(true);
    },
    select,
    place,
    destroy() {
      if (observer) observer.disconnect();
    },
  };
}
