const MIN_WIDE = 300;
const MIN_STACK = 132;

export function createSplit({ divider, work, preferences, defaults }) {
  const ratio = {
    wide: preferences.get('split-x', defaults.wide),
    stack: preferences.get('split-y', defaults.stack),
  };
  let mode = 'wide';
  let pointer = null;

  function limits() {
    const box = work.getBoundingClientRect();
    const size = mode === 'wide' ? box.width : box.height;
    const least = Math.min(0.45, (mode === 'wide' ? MIN_WIDE : MIN_STACK) / Math.max(size, 1));
    return { box, size, least };
  }

  function apply() {
    work.style.setProperty('--pg-split-x', ratio.wide.toFixed(4));
    work.style.setProperty('--pg-split-y', ratio.stack.toFixed(4));
    divider.setAttribute('aria-valuenow', String(Math.round((ratio[mode] || 0.5) * 100)));
  }

  function set(value, save) {
    if (mode === 'tabs') return;
    const { least } = limits();
    ratio[mode] = Math.min(1 - least, Math.max(least, value));
    apply();
    if (save) preferences.set(mode === 'wide' ? 'split-x' : 'split-y', Number(ratio[mode].toFixed(4)));
  }

  function fromPointer(event) {
    const { box, size } = limits();
    const offset = mode === 'wide' ? event.clientX - box.left : event.clientY - box.top;
    set(offset / Math.max(size, 1), false);
  }

  function release(event) {
    if (pointer === null || event.pointerId !== pointer) return;
    pointer = null;
    delete divider.dataset.dragging;
    delete work.dataset.resizing;
    set(ratio[mode], true);
  }

  divider.addEventListener('pointerdown', event => {
    if (pointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointer = event.pointerId;
    divider.setPointerCapture(pointer);
    divider.dataset.dragging = 'true';
    work.dataset.resizing = 'true';
    event.preventDefault();
  });
  divider.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) fromPointer(event);
  });
  divider.addEventListener('pointerup', release);
  divider.addEventListener('pointercancel', release);
  divider.addEventListener('dblclick', () => set(defaults[mode], true));
  divider.addEventListener('keydown', event => {
    const step = event.shiftKey ? 0.1 : 0.02;
    const back = mode === 'wide' ? 'ArrowLeft' : 'ArrowUp';
    const forward = mode === 'wide' ? 'ArrowRight' : 'ArrowDown';
    if (event.key === back) set(ratio[mode] - step, true);
    else if (event.key === forward) set(ratio[mode] + step, true);
    else if (event.key === 'Home') set(0, true);
    else if (event.key === 'End') set(1, true);
    else if (event.key === 'Enter') set(defaults[mode], true);
    else return;
    event.preventDefault();
  });

  apply();

  return {
    orient(next) {
      mode = next;
      divider.setAttribute('aria-orientation', mode === 'wide' ? 'vertical' : 'horizontal');
      if (mode !== 'tabs') set(ratio[mode], false);
    },
  };
}
