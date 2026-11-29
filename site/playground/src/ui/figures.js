import { h, uid } from './dom.js';

const IMAGE_URL = /^data:image\/(?:png|jpeg|gif|svg\+xml);base64,/;
const PNG_URL = 'data:image/png;base64,';
const NUMBERED = /^Figure \d+$/;
const MAX_HEIGHT = 420;
const FALLBACK = { width: 480, height: 360 };
const GAIN = 1.15;

export function isImageUrl(value) {
  return typeof value === 'string' && IMAGE_URL.test(value);
}

export function pngSize(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PNG_URL)) return null;
  let bytes;
  try {
    bytes = atob(dataUrl.slice(PNG_URL.length, PNG_URL.length + 32));
  } catch (_) {
    return null;
  }
  if (bytes.length < 24 || bytes.slice(12, 16) !== 'IHDR') return null;
  const read = at => bytes.charCodeAt(at) * 16777216 + (bytes.charCodeAt(at + 1) << 16) + (bytes.charCodeAt(at + 2) << 8) + bytes.charCodeAt(at + 3);
  const width = read(16);
  const height = read(20);
  return width > 0 && height > 0 ? { width, height } : null;
}

export function fitSize(size, maxHeight = MAX_HEIGHT) {
  if (!size || !(size.width > 0) || !(size.height > 0)) return null;
  const scale = Math.min(1, maxHeight / size.height);
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

export function sizeText(size) {
  return size ? size.width + ' × ' + size.height + ' px' : '';
}

export function createFigureNames() {
  let count = 0;
  return {
    next(name) {
      const text = typeof name === 'string' ? name.trim() : '';
      if (text && !NUMBERED.test(text)) return text;
      count += 1;
      return 'Figure ' + count;
    },
    reset() {
      count = 0;
    },
  };
}

export function figuresText(count) {
  return count === 1 ? '1 figure' : count + ' figures';
}

export function createFigure({ dataUrl, name }, { onOpen, onLoad }) {
  let natural = pngSize(dataUrl);
  const image = h('img.pg-fig-img', { alt: name, decoding: 'async', draggable: 'false' });
  const sizeLabel = h('span.pg-fig-size');
  const open = h('button.pg-textbtn.pg-fig-open', { type: 'button', 'aria-label': 'Open ' + name + ' at full size', text: 'Full size' });
  const plate = h('div.pg-fig-plate', null, image);
  const element = h('figure.pg-fig', { 'aria-label': name }, plate, h('figcaption.pg-fig-cap', null, h('span.pg-fig-name', { text: name }), sizeLabel, open));

  function apply() {
    const fit = fitSize(natural);
    if (!fit) return;
    image.width = fit.width;
    image.height = fit.height;
    sizeLabel.textContent = sizeText(natural);
  }

  apply();
  image.addEventListener('load', () => {
    if (!natural) {
      natural = image.naturalWidth && image.naturalHeight ? { width: image.naturalWidth, height: image.naturalHeight } : FALLBACK;
      apply();
    }
    onLoad();
  });
  image.src = dataUrl;

  const show = () => onOpen({ dataUrl, name, size: natural, shown: image.clientWidth, opener: open });
  open.addEventListener('click', show);
  plate.addEventListener('click', show);

  return {
    element,
    release(text) {
      element.replaceChildren(h('figcaption.pg-fig-gone', { text }));
    },
  };
}

export function createViewer(host) {
  const titleId = uid('figure');
  const title = h('h2.pg-viewer-name', { id: titleId });
  const sizeLabel = h('span.pg-viewer-size');
  const zoom = h('button.pg-textbtn', { type: 'button', 'aria-pressed': 'false', text: 'Actual size' });
  const close = h('button.pg-textbtn', { type: 'button', text: 'Close' });
  const image = h('img.pg-viewer-img', { alt: '', draggable: 'false' });
  const stage = h('div.pg-viewer-stage', null, image);
  const dialog = h('dialog.pg-viewer', { 'aria-labelledby': titleId }, h('div.pg-viewer-bar', null, title, sizeLabel, zoom, close), stage);
  let opener = null;
  let shown = 0;
  let fresh = false;

  function actual() {
    return dialog.dataset.zoom === 'actual';
  }

  function setZoom(on) {
    dialog.dataset.zoom = on ? 'actual' : 'fit';
    zoom.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) stage.tabIndex = 0;
    else stage.removeAttribute('tabindex');
  }

  function setZoomable(on) {
    zoom.hidden = !on;
    dialog.toggleAttribute('data-zoomable', on);
  }

  function measure() {
    if (actual() || !image.naturalWidth) return;
    const larger = image.naturalWidth > image.clientWidth + 1 || image.naturalHeight > image.clientHeight + 1;
    setZoomable(larger);
    if (fresh && larger && image.clientWidth <= shown * GAIN) setZoom(true);
    fresh = false;
  }

  function shut() {
    if (dialog.open) dialog.close();
  }

  zoom.addEventListener('click', () => setZoom(!actual()));
  image.addEventListener('click', () => {
    if (!zoom.hidden) setZoom(!actual());
  });
  image.addEventListener('load', measure);
  close.addEventListener('click', shut);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  dialog.addEventListener('close', () => {
    image.removeAttribute('src');
    const target = opener;
    opener = null;
    if (target && target.isConnected) target.focus();
  });

  return {
    open(figure) {
      if (!dialog.isConnected) host.append(dialog);
      opener = figure.opener;
      shown = figure.shown || 0;
      fresh = true;
      title.textContent = figure.name;
      sizeLabel.textContent = sizeText(figure.size);
      image.alt = figure.name;
      setZoom(false);
      setZoomable(false);
      image.src = figure.dataUrl;
      if (!dialog.open) dialog.showModal();
      close.focus();
      measure();
    },
    close: shut,
    destroy() {
      shut();
      dialog.remove();
    },
  };
}
