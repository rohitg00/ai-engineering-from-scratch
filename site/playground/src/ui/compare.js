import { FileDiff, registerCustomTheme } from '@pierre/diffs';

const THEME = 'pg-paper';
const PYTHON = /\.py[iw]?$/;

const INK = 'var(--pg-ink, #1a1a1a)';
const PAPER = 'var(--pg-paper, #fafaf5)';
const HAIR = 'var(--pg-hair, rgba(26, 26, 26, 0.16))';
const ADD = `var(--pg-diff-add, color-mix(in srgb, #2f9e44 14%, ${PAPER}))`;
const ADD_STRONG = `var(--pg-diff-add-strong, color-mix(in srgb, #2f9e44 32%, ${PAPER}))`;
const ADD_INK = `var(--pg-diff-add-ink, color-mix(in srgb, #2f9e44 78%, ${INK}))`;
const DEL = `var(--pg-diff-del, color-mix(in srgb, #d1453b 12%, ${PAPER}))`;
const DEL_STRONG = `var(--pg-diff-del-strong, color-mix(in srgb, #d1453b 30%, ${PAPER}))`;
const DEL_INK = `var(--pg-diff-del-ink, color-mix(in srgb, #d1453b 82%, ${INK}))`;

const SYNTAX = [
  [['comment', 'punctuation.definition.comment'], 'var(--pg-syn-c, #66655f)', 'italic'],
  [['string', 'punctuation.definition.string', 'storage.type.string', 'storage.type.format', 'constant.character.escape', 'constant.character.format'], 'var(--pg-syn-s, #2d6e35)'],
  [['constant.numeric', 'constant.language', 'constant.other.ellipsis', 'storage.type.number', 'storage.type.imaginary.number'], 'var(--pg-syn-n, #9c3d1c)'],
  [['keyword', 'storage.type', 'storage.modifier', 'keyword.operator.logical', 'variable.language.special', 'variable.parameter.function.language.special'], 'var(--pg-syn-k, #2a45d6)'],
  [['entity.name.function', 'entity.name.type', 'entity.other.inherited-class', 'meta.function-call.generic', 'support.function', 'support.type', 'punctuation.definition.decorator'], 'var(--pg-syn-f, #6a3fb5)'],
  [['variable.parameter.function.language'], 'var(--pg-syn-v, #7a5200)'],
  [['punctuation', 'keyword.operator'], 'var(--pg-syn-p, #4a4a4a)'],
];

const CSS = `
:host {
  color-scheme: inherit;
  font-variant-ligatures: none;
  --diffs-font-family: var(--pg-font-code, ui-monospace, monospace);
  --diffs-header-font-family: var(--pg-font-code, ui-monospace, monospace);
  --diffs-font-size: 13px;
  --diffs-line-height: 1.6;
  --diffs-font-features: "liga" 0, "calt" 0;
  --diffs-gap-style: 1px solid ${HAIR};
  --diffs-fg-number-override: var(--pg-mute, #66655f);
  --diffs-bg-context-override: ${HAIR};
  --diffs-bg-separator-override: ${PAPER};
  --diffs-addition-color-override: ${ADD_INK};
  --diffs-deletion-color-override: ${DEL_INK};
  --diffs-bg-addition-override: ${ADD};
  --diffs-bg-deletion-override: ${DEL};
  --diffs-bg-addition-emphasis-override: ${ADD_STRONG};
  --diffs-bg-deletion-emphasis-override: ${DEL_STRONG};
}
[data-line-type='change-addition'] {
  --diffs-computed-diff-line-bg: ${ADD};
}
[data-line-type='change-deletion'] {
  --diffs-computed-diff-line-bg: ${DEL};
}
[data-separator] {
  border-block: 1px solid ${HAIR};
}
[data-diff-span],
[data-expand-line] {
  border-radius: 0;
}
[data-no-newline] > span {
  color: var(--pg-soft, #4a4a4a);
  opacity: 1;
}
[data-expand-button]:focus-visible {
  outline: 2px solid var(--pg-accent, #3553ff);
  outline-offset: -2px;
}
`;

registerCustomTheme(THEME, async () => ({
  name: THEME,
  type: 'light',
  colors: { 'editor.foreground': INK, 'editor.background': PAPER },
  tokenColors: SYNTAX.map(([scope, foreground, fontStyle]) => ({ scope, settings: fontStyle ? { foreground, fontStyle } : { foreground } })),
}));

function fileOf(name, contents, lang) {
  return { name, contents: contents ?? '', lang };
}

function nameButtons(root) {
  for (const button of root.querySelectorAll('[data-expand-button]:not([tabindex])')) {
    button.tabIndex = 0;
    if (!button.textContent.trim()) button.setAttribute('aria-label', 'Show unchanged lines');
  }
}

function pressButton(event) {
  const button = event.target.closest && event.target.closest('[data-expand-button]');
  if (!button || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  button.click();
}

export function createCompare(host) {
  let diff = new FileDiff({
    theme: THEME,
    diffStyle: 'unified',
    disableFileHeader: true,
    hunkSeparators: 'line-info-basic',
    lineDiffType: 'word-alt',
    unsafeCSS: CSS,
  });
  let watched = null;
  const observer = new MutationObserver(() => nameButtons(watched));

  function watch() {
    const container = host.querySelector('diffs-container');
    const root = container && container.shadowRoot;
    if (!root || root === watched) return;
    observer.disconnect();
    watched = root;
    root.addEventListener('keydown', pressButton);
    observer.observe(root, { childList: true, subtree: true });
    nameButtons(root);
  }

  return {
    update({ name, before, after }) {
      if (!diff) return;
      const lang = PYTHON.test(name) ? 'python' : 'text';
      diff.render({ oldFile: fileOf(name, before, lang), newFile: fileOf(name, after, lang), containerWrapper: host });
      watch();
    },
    destroy() {
      if (!diff) return;
      observer.disconnect();
      diff.cleanUp();
      diff = null;
    },
  };
}
