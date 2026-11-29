import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState, Prec, RangeSet, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, GutterMarker, WidgetType, drawSelection, gutterLineClass, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, tooltips } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { loadLanguage } from './languages.js';

const languageSlot = new Compartment();

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.modifier, tags.self, tags.operatorKeyword], color: 'var(--pg-syn-k)' },
  { tag: [tags.string, tags.special(tags.string), tags.regexp, tags.escape, tags.character], color: 'var(--pg-syn-s)' },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], color: 'var(--pg-syn-n)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.className, tags.typeName, tags.namespace, tags.macroName, tags.meta], color: 'var(--pg-syn-f)' },
  { tag: [tags.standard(tags.variableName), tags.special(tags.variableName), tags.labelName], color: 'var(--pg-syn-v)' },
  { tag: [tags.comment], color: 'var(--pg-syn-c)', fontStyle: 'italic' },
  { tag: [tags.punctuation, tags.bracket, tags.operator, tags.derefOperator, tags.separator], color: 'var(--pg-syn-p)' },
  { tag: tags.invalid, color: 'var(--pg-danger)' },
]);

const setError = StateEffect.define();

class ErrorNote extends WidgetType {
  constructor(message) {
    super();
    this.message = message;
  }

  eq(other) {
    return other.message === this.message;
  }

  toDOM() {
    const node = document.createElement('div');
    node.className = 'pg-cm-errnote';
    node.setAttribute('role', 'note');
    const text = document.createElement('span');
    text.textContent = this.message;
    node.append(text);
    return node;
  }

  get estimatedHeight() {
    return 24;
  }
}

class ErrorGutter extends GutterMarker {
  constructor() {
    super();
    this.elementClass = 'pg-cm-errgutter';
  }
}

const errorGutter = new ErrorGutter();

const errorField = StateField.define({
  create() {
    return { marks: Decoration.none, gutter: RangeSet.empty };
  },
  update(value, transaction) {
    let next = value;
    if (transaction.docChanged) next = { marks: value.marks.map(transaction.changes), gutter: value.gutter.map(transaction.changes) };
    for (const effect of transaction.effects) {
      if (!effect.is(setError)) continue;
      if (!effect.value) {
        next = { marks: Decoration.none, gutter: RangeSet.empty };
        continue;
      }
      const doc = transaction.state.doc;
      const line = doc.line(Math.min(Math.max(effect.value.line, 1), doc.lines));
      next = {
        marks: Decoration.set([
          Decoration.line({ class: 'pg-cm-errline' }).range(line.from),
          Decoration.widget({ widget: new ErrorNote(effect.value.message), side: 1, block: true }).range(line.to),
        ]),
        gutter: RangeSet.of([errorGutter.range(line.from)]),
      };
    }
    return next;
  },
  provide: field => [
    EditorView.decorations.from(field, value => value.marks),
    gutterLineClass.from(field, value => value.gutter),
  ],
});

export function createEditor({ parent, tooltipParent, onRun, onChange, describedBy }) {
  const states = new Map();
  let active = '';
  let view = null;

  const shared = [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    history(),
    drawSelection(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    autocompletion({ icons: false, maxRenderedOptions: 30 }),
    highlightActiveLine(),
    highlightSelectionMatches(),
    search({ top: true }),
    indentUnit.of('    '),
    EditorState.tabSize.of(4),
    syntaxHighlighting(highlight),
    errorField,
    tooltips({ parent: tooltipParent }),
    Prec.highest(keymap.of([{ key: 'Mod-Enter', preventDefault: true, run: () => (onRun(), true) }])),
    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, ...completionKeymap, indentWithTab]),
    EditorView.updateListener.of(update => {
      if (update.docChanged && active) onChange(active, update.state.doc.toString());
    }),
  ];

  function stateFor({ name, text, language, readOnly }) {
    const label = readOnly ? name + ', read-only' : 'Code editor, ' + name;
    return EditorState.create({
      doc: text,
      extensions: [
        shared,
        languageSlot.of(language === 'python' ? python() : []),
        EditorState.readOnly.of(Boolean(readOnly)),
        EditorView.contentAttributes.of({ tabindex: '0', 'aria-label': label, ...(readOnly ? { 'aria-readonly': 'true' } : { 'aria-describedby': describedBy }) }),
      ],
    });
  }

  function apply(name, spec) {
    if (name === active && view) {
      view.dispatch(spec);
      return;
    }
    const state = states.get(name);
    if (state) states.set(name, state.update(spec).state);
  }

  function current(name) {
    return name === active && view ? view.state : states.get(name);
  }

  return {
    get active() {
      return active;
    },
    has(name) {
      return states.has(name);
    },
    open(file) {
      states.set(file.name, stateFor(file));
      if (file.language === 'python') return;
      loadLanguage(file.language).then(language => {
        if (language && states.has(file.name)) apply(file.name, { effects: languageSlot.reconfigure(language) });
      });
    },
    show(name) {
      const next = states.get(name);
      if (!next || name === active) return;
      if (view && active) states.set(active, view.state);
      active = name;
      if (view) view.setState(next);
      else view = new EditorView({ state: next, parent });
    },
    text(name) {
      const state = current(name);
      return state ? state.doc.toString() : '';
    },
    replace(name, text) {
      const state = current(name);
      if (!state) return;
      apply(name, { changes: { from: 0, to: state.doc.length, insert: text }, selection: { anchor: 0 }, scrollIntoView: true });
    },
    setError(name, line, message) {
      const state = current(name);
      if (!state) return;
      const target = state.doc.line(Math.min(Math.max(line, 1), state.doc.lines));
      apply(name, { effects: [setError.of({ line, message }), EditorView.scrollIntoView(target.from, { y: 'center' })], selection: { anchor: target.from } });
    },
    clearErrors() {
      for (const name of states.keys()) apply(name, { effects: setError.of(null) });
    },
    reveal(name, line) {
      this.show(name);
      if (!view) return;
      const target = view.state.doc.line(Math.min(Math.max(line, 1), view.state.doc.lines));
      view.dispatch({ selection: { anchor: target.from }, effects: EditorView.scrollIntoView(target.from, { y: 'center' }) });
      view.focus();
    },
    focus() {
      if (view) view.focus();
    },
    destroy() {
      if (view) view.destroy();
      states.clear();
    },
  };
}
