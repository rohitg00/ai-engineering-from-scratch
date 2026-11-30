import { h } from './dom.js';

const DELAY = 500;
const WARM = 400;
const GAP = 6;
const EDGE = 4;

export function createTooltip(root) {
  const tip = h('div.pg-tip', { role: 'tooltip', 'aria-hidden': 'true' });
  root.append(tip);
  let target = null;
  let timer = 0;
  let hiddenAt = 0;

  function place(node) {
    const box = root.getBoundingClientRect();
    const anchor = node.getBoundingClientRect();
    tip.textContent = node.dataset.tip;
    tip.dataset.side = 'top';
    tip.style.left = '0px';
    tip.style.top = '0px';
    const width = tip.offsetWidth;
    const height = tip.offsetHeight;
    let top = anchor.top - box.top - height - GAP;
    if (top < EDGE) {
      top = anchor.bottom - box.top + GAP;
      tip.dataset.side = 'bottom';
    }
    const centre = anchor.left - box.left + anchor.width / 2;
    const left = Math.min(Math.max(EDGE, centre - width / 2), box.width - width - EDGE);
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
    tip.style.setProperty('--pg-tip-x', Math.round(centre - left) + 'px');
  }

  function warm() {
    return performance.now() - hiddenAt < WARM;
  }

  function show(node) {
    if (!node.isConnected || !node.dataset.tip) return;
    target = node;
    place(node);
    tip.dataset.instant = warm() ? 'true' : 'false';
    tip.dataset.open = 'true';
  }

  function hide() {
    clearTimeout(timer);
    timer = 0;
    if (tip.dataset.open === 'true') hiddenAt = performance.now();
    tip.dataset.open = 'false';
    target = null;
  }

  function schedule(node) {
    clearTimeout(timer);
    if (warm() || tip.dataset.open === 'true') show(node);
    else timer = setTimeout(() => show(node), DELAY);
  }

  function tipped(event) {
    const node = event.target instanceof Element ? event.target.closest('[data-tip]') : null;
    return node && root.contains(node) ? node : null;
  }

  root.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse') return;
    const node = tipped(event);
    if (node && node !== target) schedule(node);
  });
  root.addEventListener('pointerout', event => {
    const node = tipped(event);
    if (node && !node.contains(event.relatedTarget)) hide();
  });
  root.addEventListener('focusin', event => {
    const node = tipped(event);
    if (node && node.matches(':focus-visible')) schedule(node);
  });
  root.addEventListener('focusout', hide);
  root.addEventListener('pointerdown', hide);
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !target || event.defaultPrevented) return;
    event.preventDefault();
    hide();
  });
  root.addEventListener('scroll', event => {
    if (target && event.target instanceof Node && event.target.contains(target)) place(target);
  }, true);

  return {
    hide,
    destroy() {
      clearTimeout(timer);
      tip.remove();
    },
  };
}
