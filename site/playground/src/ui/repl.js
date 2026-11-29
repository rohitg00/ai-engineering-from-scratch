import { h, uid } from './dom.js';

const MAX_ROWS = 6;
const HISTORY = 100;

export function createRepl({ onSubmit }) {
  const id = uid('repl');
  const input = h('textarea.pg-repl-input', {
    id,
    rows: '1',
    spellcheck: 'false',
    autocapitalize: 'off',
    autocomplete: 'off',
    autocorrect: 'off',
    'aria-label': 'Python prompt. Enter runs the line. Shift+Enter adds a line.',
  });
  const prompt = h('label.pg-repl-prompt', { for: id, 'aria-hidden': 'true', text: '>>>' });
  const element = h('form.pg-repl', { hidden: true }, prompt, input);
  const history = [];
  let cursor = 0;
  let draft = '';
  let busy = false;

  function resize() {
    input.rows = Math.min(MAX_ROWS, input.value.split('\n').length);
  }

  function set(value) {
    input.value = value;
    resize();
    input.setSelectionRange(value.length, value.length);
  }

  async function submit() {
    const source = input.value;
    if (busy || !source.trim()) return;
    if (history[history.length - 1] !== source) history.push(source);
    if (history.length > HISTORY) history.shift();
    cursor = history.length;
    draft = '';
    set('');
    busy = true;
    element.dataset.busy = 'true';
    try {
      await onSubmit(source);
    } finally {
      busy = false;
      delete element.dataset.busy;
    }
  }

  input.addEventListener('input', resize);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
      return;
    }
    const before = input.value.slice(0, input.selectionStart);
    const after = input.value.slice(input.selectionEnd);
    if (event.key === 'ArrowUp' && !before.includes('\n') && cursor > 0) {
      event.preventDefault();
      if (cursor === history.length) draft = input.value;
      cursor -= 1;
      set(history[cursor]);
    } else if (event.key === 'ArrowDown' && !after.includes('\n') && cursor < history.length) {
      event.preventDefault();
      cursor += 1;
      set(cursor === history.length ? draft : history[cursor]);
    }
  });
  element.addEventListener('submit', event => {
    event.preventDefault();
    submit();
  });

  return {
    element,
    setState(enabled, placeholder) {
      input.disabled = !enabled;
      input.placeholder = placeholder;
    },
    show(visible) {
      element.hidden = !visible;
    },
    focus() {
      input.focus();
    },
  };
}
