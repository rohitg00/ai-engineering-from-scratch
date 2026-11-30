import { createConsole } from './ui/console.js';
import { copyText, h, icon, isMac, uid } from './ui/dom.js';
import { createDraftStore, createPreferences } from './ui/drafts.js';
import { createTooltip } from './ui/tooltip.js';
import { createEditor } from './ui/editor.js';
import { figuresText } from './ui/figures.js';
import { createPlot } from './ui/plot.js';
import { fileCommand, languageName, listNames, localReason } from './ui/reasons.js';
import { createRepl } from './ui/repl.js';
import { decodeShare, encodeShare } from './ui/share.js';
import { createSignals } from './ui/signals.js';
import { createSplit } from './ui/split.js';
import { createTabs } from './ui/tabs.js';

export { createRuntime } from './runtime/client.js';

const SAVE_DELAY = 300;
const COMPARE_DELAY = 250;
const STOP_GUARD = 250;
const RUN_LIMIT_MS = 120000;
const FEEDBACK = 1600;
const PYTHON_SIZE = 'about 6 MB';
const SCRATCH = 'scratch.py';
const SCRATCH_TEXT = '# Your own Python for this lesson. It is not part of the lesson code.\n# Paste a snippet from the lesson, change it, and press Run.\n\nprint("Hello from the Playground")\n';

function formatDuration(ms, ticking) {
  if (ms < 1000 && !ticking) return Math.round(ms) + ' ms';
  const seconds = ms / 1000;
  if (seconds < 60) return seconds.toFixed(ticking || seconds >= 10 ? 1 : 2) + ' s';
  return Math.floor(seconds / 60) + ' min ' + String(Math.floor(seconds % 60)).padStart(2, '0') + ' s';
}

function spokenDuration(ms) {
  return ms < 1000 ? Math.round(ms) + ' milliseconds' : (ms / 1000).toFixed(1) + ' seconds';
}

function errorLabel(error) {
  return (error.type ? error.type + ': ' : '') + error.message;
}

function failureMessage(failure) {
  return String(failure && failure.message || failure);
}

function textButton(label, onClick, className = 'pg-textbtn') {
  return h('button.' + className, { type: 'button', onclick: onClick, text: label });
}

function copyButton(getText, label) {
  const text = h('span', { text: label });
  const button = h('button.pg-textbtn.pg-copy', { type: 'button' }, icon('copy'), text);
  let timer = 0;
  button.addEventListener('click', async () => {
    const done = await copyText(getText());
    text.textContent = done ? 'Copied' : 'Copy failed';
    clearTimeout(timer);
    timer = setTimeout(() => {
      text.textContent = label;
    }, FEEDBACK);
  });
  return button;
}

function commandBlock(command) {
  return h('div.pg-cmd', null, h('code.pg-cmd-text', { text: command }), copyButton(() => command, 'Copy'));
}

export function mount(container, { lesson, loadFile, runtime, storage = null, layout = 'dock', share = null, links = [] }) {
  const needsJspi = Boolean(lesson.run.jspi && runtime && runtime.jspi === false);
  if (needsJspi) lesson = { ...lesson, run: { ...lesson.run, mode: 'local', reason: 'jspi' } };
  const local = !runtime;
  const lessonRuns = !local && lesson.run.mode === 'browser';
  const howTo = local || (!lessonRuns && lesson.files.length > 0);
  const supportNames = lesson.support || [];
  const supportLoads = new Map();
  const loadSupport = name => {
    if (!supportLoads.has(name)) supportLoads.set(name, Promise.resolve().then(() => loadFile(name)).catch(failure => {
      supportLoads.delete(name);
      throw failure;
    }));
    return supportLoads.get(name);
  };
  const lessonEntry = lessonRuns ? lesson.entry || '' : '';
  const files = lesson.files.slice().sort((a, b) => Number(b.name === lesson.entry) - Number(a.name === lesson.entry));
  if (!local) files.push({ name: SCRATCH, language: 'python' });
  const fileOf = name => files.find(file => file.name === name);
  const isEditable = file => !local && file.language === 'python' && (lessonRuns || file.name === SCRATCH);
  const pythonNames = files.filter(file => file.language === 'python').map(file => file.name);
  const runNames = lessonRuns ? pythonNames : pythonNames.filter(name => name === SCRATCH);
  const readFile = name => (name === SCRATCH ? SCRATCH_TEXT : loadFile(name));
  const drafts = createDraftStore(storage, lesson.path);
  const preferences = createPreferences(storage);
  const runKey = isMac() ? 'Cmd+Enter' : 'Ctrl+Enter';
  const canEvaluate = !local && typeof runtime.evaluate === 'function';

  const original = new Map();
  const loads = new Map();
  const loadState = new Map();
  const edited = new Set();
  const unsaved = new Set();
  const upstream = new Set();
  const arrivals = new Map();
  const examples = new Map();
  const saveTimers = new Map();
  const shareUrl = share && share.url ? share.url : '';
  const incoming = share && share.hash ? decodeShare(share.hash).catch(() => null) : Promise.resolve(null);
  let shareTimer = 0;

  let destroyed = false;
  let mode = '';
  let face = 'code';
  let view = local ? 'local' : 'output';
  let runTarget = '';
  let localPanel = null;
  let activeFile = files[0] ? files[0].name : '';
  if (!lessonRuns && !local) activeFile = SCRATCH;
  let running = false;
  let runStarted = 0;
  let hasRun = false;
  let namespaceLive = false;
  let loadFailed = false;
  let clock = null;
  let clockTimer = 0;
  let undoState = null;
  let compare = null;
  let compareModule = null;
  let compareLoading = null;
  let compareTimer = 0;
  let plotFrame = 0;
  let plotVersion = -1;
  let pythonSeen = preferences.get('python', false);
  let focusWanted = false;
  let evaluating = false;

  const ids = { code: uid('code'), log: uid('log'), plot: uid('plot'), compare: uid('compare'), local: uid('local'), hint: uid('hint') };

  const root = h('section.pg', { 'data-layout': layout, 'data-run': 'idle', 'aria-label': 'Playground for ' + lesson.title });
  const live = h('span.pg-sr', { role: 'status' });

  const fileTabs = createTabs({ label: 'Files', className: 'pg-files', onSelect: name => selectFile(name, true) });
  const viewTabs = createTabs({ label: 'Views', className: 'pg-views', onSelect: (id, { keyboard }) => selectView(id, { instant: keyboard, fromTab: true }) });

  const runButton = h('button.pg-run', { type: 'button' }, h('span.pg-run-face', null, icon('play'), h('span', { text: 'Run' })));
  const stopButton = h('button.pg-run.pg-run--stop', { type: 'button', hidden: true, 'data-tip': 'Stop the program' }, h('span.pg-run-face', null, icon('stop'), h('span', { text: 'Stop' })));
  const runSlot = h('div.pg-runslot', { hidden: local }, runButton, stopButton);

  const notice = h('div.pg-notice', { hidden: true });
  const codeState = h('div.pg-code-state');
  const codeHost = h('div.pg-code', { id: ids.code, role: 'tabpanel' }, codeState);
  const statusText = h('span.pg-status-text');
  const hint = h('span.pg-status-hint', { id: ids.hint, text: 'Esc then Tab leaves the editor' });
  const undoButton = textButton('Undo', () => undoReset());
  const undoBox = h('span.pg-status-undo', { hidden: true }, h('span', { text: 'Reset to lesson code.' }), undoButton);
  const resetButton = h('button.pg-textbtn', { type: 'button', hidden: true, 'aria-label': 'Reset to lesson code', onclick: () => resetFile(activeFile) },
    h('span.pg-long', { text: 'Reset to lesson code' }), h('span.pg-short', { text: 'Reset' }));
  const shareLabel = h('span', { text: 'Share' });
  const shareButton = h('button.pg-textbtn.pg-share', { type: 'button', hidden: true, 'data-tip': 'Copy a link to this code', onclick: () => shareFile(activeFile) }, shareLabel);
  const status = h('div.pg-status', null, statusText, hint, undoBox, shareButton, resetButton);
  const codeHead = h('div.pg-codehead', null, fileTabs.element, runSlot);
  const codePane = h('section.pg-pane.pg-pane--code', { 'aria-label': 'Code' }, codeHead, notice, codeHost, status);

  const readoutLabel = h('span.pg-readout-label');
  const readoutTime = h('span.pg-readout-time');
  const readout = h('div.pg-readout', { 'aria-hidden': 'true', 'data-kind': 'quiet' }, readoutLabel, readoutTime);
  const wrapButton = h('button.pg-iconbtn', { type: 'button', 'aria-pressed': 'false', 'aria-label': 'Wrap long lines', 'data-tip': 'Wrap long lines', onclick: () => setWrap(wrapButton.getAttribute('aria-pressed') !== 'true') }, icon('wrap'));
  const copyOutput = h('button.pg-iconbtn', { type: 'button', 'aria-label': 'Copy all output', 'data-tip': 'Copy all output' }, icon('copy'));
  const clearOutput = h('button.pg-iconbtn', { type: 'button', 'aria-label': 'Clear output', 'data-tip': 'Clear output', onclick: () => clearLog() }, icon('clear'));
  const actions = h('div.pg-actions', { hidden: local }, wrapButton, copyOutput, clearOutput);
  const meta = h('div.pg-meta', null, actions, readout);
  const outHead = h('div.pg-outhead', null, viewTabs.element, meta);
  const runline = h('div.pg-runline', { 'aria-hidden': 'true' }, h('span'));
  const outBody = h('div.pg-out');
  const outPane = h('section.pg-pane.pg-pane--out', { 'aria-label': local ? 'How to run this lesson' : 'Output' }, outHead, runline, outBody);

  const divider = h('div.pg-divider', { role: 'separator', tabindex: '0', 'aria-label': 'Resize code and output', 'aria-controls': ids.code, 'aria-valuemin': '0', 'aria-valuemax': '100' });
  const top = h('div.pg-top');
  const work = h('div.pg-work', null, top, codePane, divider, outPane);

  if (layout === 'page') {
    root.append(h('header.pg-head', null,
      lesson.url ? h('a.pg-back', { href: lesson.url }, icon('back'), h('span', { text: 'Lesson' })) : null,
      h('h1.pg-title', { text: lesson.title }),
      lesson.sourceUrl ? h('a.pg-source', { href: lesson.sourceUrl, target: '_blank', rel: 'noopener' }, h('span', { text: 'Source' }), icon('out')) : null,
    ));
  }
  root.append(work, live);
  container.appendChild(root);
  const tooltip = createTooltip(root);

  const signals = createSignals();
  const plot = local ? null : createPlot();
  const log = local ? null : createConsole({
    files: pythonNames,
    onOpen: (name, line) => openAt(name, line),
    onLine(text) {
      signals.push(text);
      schedulePlot();
    },
  });
  const repl = canEvaluate ? createRepl({ onSubmit: source => evaluate(source) }) : null;
  const compareHost = h('div.pg-compare', { id: ids.compare, role: 'tabpanel', tabindex: '0', hidden: true });

  const editor = createEditor({
    parent: codeHost,
    tooltipParent: root,
    describedBy: ids.hint,
    onRun: () => run(),
    onChange: (name, text) => handleChange(name, text),
  });

  const split = createSplit({ divider, work, preferences, defaults: { wide: local ? 0.6 : 0.5, stack: 0.55 } });

  function announce(text) {
    live.textContent = text;
  }

  function hasOutput() {
    return log.lineCount > 0 || log.figureCount > 0;
  }

  function outputSummary() {
    const lines = log.lineCount === 1 ? '1 line of output' : log.lineCount + ' lines of output';
    return (log.figureCount ? lines + ' and ' + figuresText(log.figureCount) : lines) + '.';
  }

  function prose(text, className = 'pg-prose') {
    return h('p.' + className, { text });
  }

  function setReadout(kind, label, time = '') {
    readout.dataset.kind = kind;
    readoutLabel.textContent = label;
    readoutTime.textContent = time;
  }

  function startClock() {
    stopClock();
    clock = performance.now();
    readoutTime.textContent = formatDuration(0, true);
    clockTimer = setInterval(() => {
      readoutTime.textContent = formatDuration(performance.now() - clock, true);
    }, 100);
  }

  function stopClock() {
    clearInterval(clockTimer);
    clockTimer = 0;
    return clock === null ? 0 : performance.now() - clock;
  }

  function idleNote() {
    const lines = [prose('Output appears here. Press ' + runKey + ' to run ' + target() + '.')];
    const extra = [];
    if (runtime.state === 'booting' && !pythonSeen) extra.push('Python is downloading now, ' + PYTHON_SIZE + '. This happens once. After that it starts from the browser cache.');
    else if (runtime.state === 'idle' && !pythonSeen) extra.push('Python downloads on the first run, ' + PYTHON_SIZE + '. After that it starts from the browser cache.');
    const lessonTarget = target() === lessonEntry;
    const packages = lessonTarget ? lesson.run.packages || [] : [];
    if (packages.length) extra.push('This lesson also loads ' + listNames(packages) + '.');
    if (lessonTarget && lesson.run.seconds >= 5) extra.push('This program runs for about ' + Math.round(lesson.run.seconds) + ' seconds.');
    if (extra.length) lines.push(prose(extra.join(' '), 'pg-prose.pg-prose--soft'));
    return lines.concat(practiceLinks());
  }

  function practiceLinks() {
    return links.map(link => h('p.pg-prose.pg-prose--soft', null, h('a.pg-link', { href: link.href }, h('span', { text: link.label }))));
  }

  function showIdleNote() {
    if (log && !hasRun && !running) log.setNote(...idleNote());
  }

  function renderStatus() {
    const file = fileOf(activeFile);
    const ready = file && loadState.get(file.name) === 'ready';
    let text = '';
    if (ready && !isEditable(file)) text = languageName(file.language) + ', read-only';
    else if (ready && !edited.has(file.name)) text = 'Python';
    else if (ready && arrivals.has(file.name)) text = 'From a shared link, not saved';
    else if (ready && examples.has(file.name)) text = 'Lesson example, not saved';
    else if (ready && unsaved.has(file.name)) text = drafts.available ? 'Edited, not saved. Browser storage is full or blocked.' : 'Edited, not saved';
    else if (ready) text = 'Edited, saved in this browser';
    statusText.textContent = text;
    hint.hidden = !(ready && isEditable(file));
    const showUndo = Boolean(undoState && undoState.name === activeFile);
    undoBox.hidden = !showUndo;
    resetButton.hidden = showUndo || !(ready && isEditable(file) && edited.has(file.name));
    shareButton.hidden = !(shareUrl && ready && isEditable(file) && edited.has(file.name));
  }

  function consumeShare() {
    if (share && typeof share.consumed === 'function') share.consumed();
  }

  async function shareFile(name) {
    const fragment = await encodeShare(name, editor.text(name));
    const copied = fragment ? await copyText(shareUrl + '#' + fragment) : false;
    let message = 'Copy failed';
    if (!fragment) message = 'Too long for a link';
    else if (copied) message = 'Link copied';
    shareLabel.textContent = message;
    announce(copied ? 'Link copied. Anyone who opens it sees this code.' : message + '.');
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => {
      shareLabel.textContent = 'Share';
    }, FEEDBACK);
  }

  function keepShared(name) {
    arrivals.delete(name);
    save(name);
    consumeShare();
    renderNotice();
    editor.focus();
  }

  function discardShared(name) {
    const previous = arrivals.get(name);
    arrivals.delete(name);
    editor.replace(name, previous);
    consumeShare();
    renderNotice();
    announce('Shared code removed.');
    editor.focus();
  }

  function restoreDraft(name) {
    const { previous } = examples.get(name);
    examples.delete(name);
    editor.replace(name, previous);
    renderNotice();
    announce('Your code is back.');
    editor.focus();
  }

  function renderNotice() {
    const file = fileOf(activeFile);
    const nodes = [];
    if (file && examples.has(file.name)) {
      nodes.push(
        prose('This is code from the lesson. Your own ' + file.name + ' is kept until you edit this code.', 'pg-notice-text'),
        h('div.pg-notice-actions', null, textButton('Restore my code', () => restoreDraft(file.name))),
      );
    } else if (file && arrivals.has(file.name)) {
      nodes.push(
        prose('This code came from a shared link, not from the lesson. Read it before you run it.', 'pg-notice-text'),
        h('div.pg-notice-actions', null,
          textButton('Compare with lesson code', () => selectView('compare')),
          textButton('Keep this code', () => keepShared(file.name)),
          textButton('Remove it', () => discardShared(file.name)),
        ),
      );
    } else if (file && upstream.has(file.name)) {
      nodes.push(
        prose('The lesson code changed after you saved this draft.', 'pg-notice-text'),
        h('div.pg-notice-actions', null,
          textButton('Compare with lesson code', () => selectView('compare')),
          textButton('Keep my draft', () => keepDraft(file.name)),
          textButton('Use lesson code', () => resetFile(file.name)),
        ),
      );
    } else if (file && !local && file.language === 'python' && !isEditable(file) && loadState.get(file.name) === 'ready') {
      nodes.push(prose(localReason(lesson.run) + ' This file is read-only here. Your own code runs in ' + SCRATCH + '.', 'pg-notice-text'));
      if (lesson.command) nodes.push(commandBlock(lesson.command));
    } else if (file && file.language !== 'python' && loadState.get(file.name) === 'ready' && (lesson.entry || file !== files[0])) {
      const command = fileCommand(lesson, file);
      nodes.push(prose(file.name + ' is ' + languageName(file.language) + '. It does not run in the browser.' + (command ? ' To run it on your computer:' : ''), 'pg-notice-text'));
      if (command) nodes.push(commandBlock(command));
    }
    notice.replaceChildren(...nodes);
    notice.hidden = !nodes.length;
  }

  function renderCodeState() {
    const name = activeFile;
    const state = loadState.get(name);
    codeState.hidden = state === 'ready';
    if (state === 'ready') return;
    if (state === 'failed') {
      codeState.replaceChildren(
        prose('Could not load ' + name + '. Check your connection, then try again.'),
        textButton('Try again', () => {
          load(name).catch(() => {});
          renderCodeState();
        }, 'pg-textbtn.pg-textbtn--solid'),
      );
    } else codeState.replaceChildren(prose('Loading ' + name, 'pg-code-loading'));
  }

  function renderFile() {
    if (loadState.get(activeFile) === 'ready') editor.show(activeFile);
    renderCodeState();
    renderStatus();
    renderNotice();
  }

  function updateCompareTab() {
    if (local) return;
    viewTabs.show('compare', edited.size > 0 || view === 'compare');
  }

  function setEdited(name, on) {
    if (on === edited.has(name)) return;
    if (on) edited.add(name);
    else edited.delete(name);
    fileTabs.mark(name, on, 'edited');
    updateCompareTab();
  }

  function save(name) {
    clearTimeout(saveTimers.get(name));
    saveTimers.delete(name);
    if (!original.has(name) || arrivals.has(name) || examples.has(name)) return;
    const stored = drafts.save(name, editor.text(name), original.get(name));
    const failed = !stored && edited.has(name);
    if (failed === unsaved.has(name)) return;
    if (failed) unsaved.add(name);
    else unsaved.delete(name);
    if (name === activeFile) renderStatus();
  }

  function flushSaves() {
    for (const name of Array.from(saveTimers.keys())) save(name);
  }

  function handleChange(name, text) {
    if (examples.has(name) && examples.get(name).text !== text) {
      examples.delete(name);
      renderNotice();
    }
    setEdited(name, text !== original.get(name));
    clearTimeout(saveTimers.get(name));
    saveTimers.set(name, setTimeout(() => save(name), SAVE_DELAY));
    if (undoState) undoState = null;
    if (arrivals.has(name)) consumeShare();
    if (hasRun && !running) root.dataset.stale = 'true';
    renderStatus();
    if (view === 'compare') scheduleCompare();
  }

  function resetFile(name) {
    const previous = editor.text(name);
    editor.replace(name, original.get(name));
    if (upstream.delete(name)) renderNotice();
    undoState = { name, text: previous };
    renderStatus();
    announce('Reset to lesson code.');
    undoButton.focus();
  }

  function undoReset() {
    if (!undoState) return;
    const { name, text } = undoState;
    editor.replace(name, text);
    editor.focus();
    announce('Your code is back.');
  }

  function keepDraft(name) {
    upstream.delete(name);
    save(name);
    renderNotice();
    editor.focus();
  }

  function load(name) {
    if (loads.has(name)) return loads.get(name);
    loadState.set(name, 'loading');
    const promise = Promise.all([Promise.resolve().then(() => readFile(name)), incoming]).then(([text, sharedCode]) => {
      if (destroyed) return;
      const file = fileOf(name);
      original.set(name, text);
      let initial = text;
      const draft = isEditable(file) ? drafts.load(name, text) : null;
      if (draft) {
        initial = draft.text;
        if (draft.upstreamChanged) upstream.add(name);
      }
      if (sharedCode && sharedCode.name === name && isEditable(file) && sharedCode.text !== initial) {
        arrivals.set(name, initial);
        initial = sharedCode.text;
      }
      editor.open({ name, text: initial, language: file.language, readOnly: !isEditable(file) });
      loadState.set(name, 'ready');
      setEdited(name, initial !== text);
      if (name !== activeFile) return;
      renderFile();
      if (focusWanted) focusEditor();
    }, error => {
      if (destroyed) return;
      loads.delete(name);
      loadState.set(name, 'failed');
      if (name === activeFile) renderFile();
      throw error;
    });
    loads.set(name, promise);
    return promise;
  }

  function focusEditor() {
    focusWanted = false;
    const active = document.activeElement;
    if (!active || active === document.body || active.contains(root)) editor.focus();
  }

  function target() {
    return activeFile === SCRATCH || !lessonEntry ? SCRATCH : lessonEntry;
  }

  function fileTip(name) {
    if (name === SCRATCH) return 'Your own code. Press Run while this file is open to run it.';
    return name === lessonEntry ? 'Runs when you press Run' : null;
  }

  function updateRunTip() {
    runButton.dataset.tip = 'Run ' + target() + ' (' + runKey + ')';
  }

  function selectFile(name, fromTab = false) {
    if (!fileOf(name)) return;
    activeFile = name;
    updateRunTip();
    showIdleNote();
    if (!fromTab) fileTabs.select(name, { instant: true });
    codeHost.setAttribute('aria-labelledby', tabIds.get(name));
    if (!loads.has(name)) load(name).catch(() => {});
    renderFile();
    if (view === 'compare') showCompare();
  }

  function openAt(name, line) {
    if (!fileOf(name)) return;
    if (mode === 'tabs') selectView('code', { instant: true });
    selectFile(name);
    load(name).then(() => editor.reveal(name, line), () => {});
  }

  function setWrap(on) {
    wrapButton.setAttribute('aria-pressed', on ? 'true' : 'false');
    log.setWrap(on);
    preferences.set('wrap', on);
  }

  function clearLog() {
    log.clear();
    signals.reset();
    refreshPlot();
    log.setNote(prose('Output cleared.'));
    announce('Output cleared.');
  }

  function refreshPlot() {
    plotFrame = 0;
    if (!plot || plotVersion === signals.version) return;
    plotVersion = signals.version;
    const series = signals.series();
    viewTabs.show('plot', series.length > 0 || view === 'plot');
    if (view === 'plot') plot.update(series);
  }

  function schedulePlot() {
    if (!plotFrame) plotFrame = requestAnimationFrame(refreshPlot);
  }

  function renderCompareMessage(...nodes) {
    if (compare) {
      compare.destroy();
      compare = null;
    }
    compareHost.replaceChildren(...nodes);
  }

  function showCompare() {
    const file = fileOf(activeFile);
    if (!file || !isEditable(file)) {
      renderCompareMessage(prose(activeFile + ' is read-only. Open a Python file to compare your edits.'));
      return;
    }
    if (!edited.has(file.name)) {
      renderCompareMessage(prose(file.name + ' matches the lesson code.'));
      return;
    }
    if (!compareModule) {
      if (compareLoading) return;
      compareHost.replaceChildren(prose('Loading the compare view.', 'pg-prose.pg-prose--soft'));
      compareLoading = import('./ui/compare.js').then(module => {
        compareModule = module;
        if (!destroyed && view === 'compare') showCompare();
      }, () => {
        compareLoading = null;
        if (destroyed) return;
        compareHost.replaceChildren(prose('The compare view did not load. Check your connection, then try again.'), textButton('Try again', () => showCompare(), 'pg-textbtn.pg-textbtn--solid'));
      });
      return;
    }
    if (!compare) {
      compareHost.replaceChildren();
      compare = compareModule.createCompare(compareHost);
    }
    compare.update({ name: file.name, before: original.get(file.name), after: editor.text(file.name) });
  }

  function scheduleCompare() {
    clearTimeout(compareTimer);
    compareTimer = setTimeout(showCompare, COMPARE_DELAY);
  }

  function replPlaceholder(usable) {
    if (usable) return 'Type Python. Enter runs it.';
    if (running) return 'This prompt is ready when the run ends.';
    if (hasRun) return 'Run the file again to use this prompt.';
    return 'Run the file. Then type Python here.';
  }

  function updateRepl() {
    if (!repl) return;
    repl.show(view === 'output');
    const usable = namespaceLive && !running;
    repl.setState(usable, replPlaceholder(usable));
  }

  function selectView(id, { instant = false, fromTab = false } = {}) {
    const focused = root.contains(document.activeElement) ? document.activeElement : null;
    if (id === 'code') face = 'code';
    else {
      face = 'out';
      view = id;
    }
    root.dataset.face = face;
    root.dataset.view = view;
    if (!fromTab) viewTabs.select(mode === 'tabs' && face === 'code' ? 'code' : view, { instant });
    if (localPanel) localPanel.hidden = view !== 'local';
    if (!local) {
      log.element.hidden = view !== 'output';
      plot.element.hidden = view !== 'plot';
      compareHost.hidden = view !== 'compare';
      actions.dataset.idle = view === 'output' ? 'false' : 'true';
      if (view === 'plot') {
        plotVersion = -1;
        refreshPlot();
      }
      if (view === 'compare') showCompare();
      viewTabs.show('plot', signals.series().length > 0 || view === 'plot');
      updateCompareTab();
      updateRepl();
    }
    if (focused && !focused.getClientRects().length) viewTabs.select(viewTabs.selected, { instant: true, focus: true });
  }

  function applyMode() {
    const next = getComputedStyle(work).getPropertyValue('--pg-mode').trim() || 'wide';
    if (next === mode) return;
    mode = next;
    if (mode === 'tabs') top.append(viewTabs.element, runSlot);
    else {
      outHead.prepend(viewTabs.element);
      codeHead.append(runSlot);
    }
    viewTabs.show('code', mode === 'tabs');
    split.orient(mode);
    selectView(mode === 'tabs' && face === 'code' ? 'code' : view, { instant: true });
    fileTabs.place(true);
  }

  function showStop(on) {
    runButton.hidden = on;
    stopButton.hidden = !on;
  }

  function setRunning(on) {
    running = on;
    showStop(on);
    updateRepl();
  }

  function failRuntime(detail) {
    loadFailed = true;
    stopClock();
    setReadout('error', 'Python did not load');
    root.dataset.run = 'error';
    if (!log) return;
    const nodes = [prose('Python did not load. Check your connection, then press Run to try again.')];
    if (detail) nodes.push(h('p.pg-detail', { text: detail }));
    if (hasOutput()) log.setEnd(...nodes);
    else log.setNote(...nodes);
    announce('Python did not load.');
  }

  function finish(result) {
    log.settle();
    refreshPlot();
    const measured = stopClock();
    const ms = result.ms || measured;
    setRunning(false);
    hasRun = true;
    namespaceLive = runtime.state === 'ready' && result.status !== 'stopped';
    const time = formatDuration(ms, false);
    const endNotes = [];
    let spoken = '';
    if (result.status === 'ok') {
      setReadout('ok', 'Exit ' + result.exitCode, time);
      root.dataset.run = 'ok';
      spoken = 'Finished. Exit code ' + result.exitCode + ' in ' + spokenDuration(ms) + '. ' + outputSummary();
      if (!hasOutput()) log.setNote(prose('The program ended with no output.'));
      endNotes.push(...practiceLinks());
    } else if (result.status === 'stopped') {
      setReadout('warn', 'Stopped', time);
      root.dataset.run = 'stopped';
      spoken = 'Stopped after ' + spokenDuration(ms) + '.';
      const text = 'Stopped. Python starts again on the next run.';
      if (hasOutput()) endNotes.push(prose(text, 'pg-prose.pg-prose--soft'));
      else log.setNote(prose(text));
    } else if (result.status === 'timeout') {
      setReadout('error', 'Timed out', time);
      root.dataset.run = 'error';
      spoken = 'The program passed the time limit and was stopped.';
      const stopped = 'The program passed the time limit of the browser and was stopped.';
      if (runTarget === lessonEntry && lesson.command) endNotes.push(prose(stopped + ' To run all of it, use your computer:', 'pg-prose.pg-prose--soft'), commandBlock(lesson.command));
      else endNotes.push(prose(stopped, 'pg-prose.pg-prose--soft'));
    } else if (loadFailed || (result.error && result.error.type === 'LoadError')) {
      failRuntime(result.error ? result.error.message : '');
    } else {
      const error = result.error;
      setReadout('error', 'Exit ' + result.exitCode, time);
      root.dataset.run = 'error';
      if (error && !error.traceback && error.message) log.write('stderr', errorLabel(error) + '\n');
      const summary = error ? errorLabel(error) : 'The program stopped with an error.';
      spoken = 'The program stopped with an error. ' + summary;
      if (error && error.file && error.line && fileOf(error.file) && loadState.get(error.file) === 'ready') {
        selectFile(error.file);
        editor.setError(error.file, error.line, summary);
        viewTabs.mark('code', true, 'an error line is marked');
        spoken += ' Line ' + error.line + ' of ' + error.file + ' is marked.';
      }
      log.settle();
    }
    if (result.truncated) endNotes.push(prose('The output was cut here. The program printed more than the console keeps.', 'pg-prose.pg-prose--soft'));
    if (endNotes.length) log.setEnd(...endNotes);
    if (spoken) announce(spoken);
    updateRepl();
    root.dispatchEvent(new CustomEvent('playground:run', { bubbles: true, detail: { path: lesson.path, lesson: Boolean(lessonEntry) && runTarget === lessonEntry, status: result.status, exitCode: result.exitCode, ms: result.ms } }));
  }

  async function run() {
    if (local || running || evaluating || destroyed) return;
    setRunning(true);
    runStarted = performance.now();
    loadFailed = false;
    namespaceLive = false;
    delete root.dataset.stale;
    root.dataset.run = 'busy';
    editor.clearErrors();
    viewTabs.mark('code', false);
    log.clear();
    signals.reset();
    refreshPlot();
    if (view === 'compare' || (mode === 'tabs' && face === 'code')) selectView(view === 'compare' ? 'output' : view, { instant: true });
    if (runtime.state === 'ready') setReadout('busy', 'Starting');
    else setReadout('busy', 'Loading Python');
    startClock();
    if (runtime.state !== 'ready') log.setNote(prose(pythonSeen ? 'Python is starting.' : 'Python is downloading, ' + PYTHON_SIZE + '. This happens once. After that it starts from the browser cache.', 'pg-prose.pg-prose--soft'));
    else log.setNote();
    runTarget = target();
    announce('Running ' + runTarget + '.');
    let names = runNames;
    let supports = supportNames;
    let supportTexts = [];
    try {
      const named = (name, loader) => loader(name).catch(() => Promise.reject(name));
      if (runTarget === SCRATCH) {
        await named(SCRATCH, load);
        const loaded = await Promise.allSettled(runNames.map(name => load(name)));
        names = runNames.filter((name, index) => loaded[index].status === 'fulfilled');
        const extra = await Promise.allSettled(supportNames.map(name => loadSupport(name)));
        supports = supportNames.filter((name, index) => extra[index].status === 'fulfilled');
        supportTexts = extra.filter(item => item.status === 'fulfilled').map(item => item.value);
      } else {
        await Promise.all(runNames.map(name => named(name, load)));
        supportTexts = await Promise.all(supportNames.map(name => named(name, loadSupport)));
      }
    } catch (failed) {
      const what = typeof failed === 'string' ? failed.split('/').pop() : 'A lesson file';
      stopClock();
      setRunning(false);
      root.dataset.run = 'error';
      setReadout('error', 'Files did not load');
      log.setNote(prose(what + ' did not load, so the program cannot run. Check your connection, then press Run.'));
      announce('The lesson files did not load.');
      return;
    }
    if (destroyed || !running) return;
    const sources = names.map(name => ({ path: name, text: editor.text(name) })).concat(supports.map((name, index) => ({ path: name, text: supportTexts[index] })));
    let result;
    try {
      result = await runtime.run({ lessonPath: lesson.path, files: sources, entry: runTarget }, { onOutput: (stream, text) => log.write(stream, text), onFigure: log.addFigure, limitMs: RUN_LIMIT_MS });
      if (result && result.error && result.error.hint) log.write('stderr', result.error.hint + '\n');
    } catch (failure) {
      result = { status: 'error', exitCode: 1, ms: 0, truncated: false, error: { type: 'RuntimeError', message: failureMessage(failure), file: '', line: 0, traceback: '' } };
    }
    if (!destroyed) finish(result);
  }

  function stop() {
    if (evaluating) {
      runtime.stop();
      return;
    }
    if (!running || performance.now() - runStarted < STOP_GUARD) return;
    runtime.stop();
  }

  async function evaluate(source) {
    log.setEnd();
    log.write('echo', source.split('\n').map((line, index) => (index ? '... ' : '>>> ') + line).join('\n') + '\n');
    let printed = false;
    let stopped = false;
    evaluating = true;
    showStop(true);
    try {
      const result = await runtime.evaluate(source, {
        onOutput(stream, text) {
          printed = true;
          log.write(stream, text);
        },
        onFigure: log.addFigure,
        limitMs: RUN_LIMIT_MS,
      });
      const timedOut = Boolean(result && result.status === 'timeout');
      stopped = timedOut || Boolean(result && result.status === 'stopped');
      const error = result && result.error;
      if (timedOut) log.write('stderr', 'This code passed the time limit of the browser and was stopped. Run the program again to use this prompt.\n');
      else if (stopped) log.write('stderr', 'Stopped. Run the program again to use this prompt.\n');
      else if (error && !printed) log.write('stderr', (error.traceback || errorLabel(error)) + '\n');
    } catch (failure) {
      log.write('stderr', failureMessage(failure) + '\n');
    }
    evaluating = false;
    if (destroyed) return;
    if (!running) showStop(false);
    namespaceLive = runtime.state === 'ready' && !stopped;
    updateRepl();
    schedulePlot();
  }

  function buildLocalPanel() {
    const command = lesson.entry ? lesson.command : fileCommand(lesson, files[0] || { language: '', name: '' });
    return h('div.pg-local', { id: ids.local, role: 'tabpanel', tabindex: '0' },
      prose(localReason(lesson.run)),
      command ? prose('To run it, open a terminal in your copy of the repository and use this command:') : null,
      command ? commandBlock(command) : null,
      lesson.sourceUrl ? h('p.pg-prose', null, h('a.pg-link', { href: lesson.sourceUrl, target: '_blank', rel: 'noopener' }, h('span', { text: 'Open the code folder on GitHub' }), icon('out'))) : null,
      local ? null : prose('Your own Python still runs here. Open ' + SCRATCH + ' and press Run.'),
      practiceLinks(),
    );
  }

  const tabIds = new Map();
  for (const file of files) {
    const tabId = uid('file');
    tabIds.set(file.name, tabId);
    fileTabs.add(file.name, { text: file.name, tabId, controls: ids.code, tip: fileTip(file.name) });
  }
  const viewTabIds = { code: uid('view'), main: uid('view'), plot: uid('view'), compare: uid('view'), local: uid('view') };
  viewTabs.add('code', { text: 'Code', tabId: viewTabIds.code, controls: ids.code });
  function addLocalPanel(tabId) {
    viewTabs.add('local', { text: 'How to run', tabId, controls: ids.local });
    localPanel = buildLocalPanel();
    localPanel.setAttribute('aria-labelledby', tabId);
    outBody.append(localPanel);
  }
  if (local) {
    addLocalPanel(viewTabIds.main);
    setReadout('quiet', 'Runs on your computer');
  } else {
    viewTabs.add('output', { text: 'Output', tabId: viewTabIds.main, controls: ids.log });
    viewTabs.add('plot', { text: 'Plot', tabId: viewTabIds.plot, controls: ids.plot, tip: 'Curves of the values the program prints for each epoch or step' });
    viewTabs.add('compare', { text: 'Compare', tabId: viewTabIds.compare, controls: ids.compare, tip: 'Compare with lesson code' });
    viewTabs.show('plot', false);
    viewTabs.show('compare', false);
    log.element.id = ids.log;
    log.element.setAttribute('role', 'tabpanel');
    log.element.setAttribute('aria-labelledby', viewTabIds.main);
    plot.element.id = ids.plot;
    plot.element.setAttribute('role', 'tabpanel');
    plot.element.setAttribute('aria-labelledby', viewTabIds.plot);
    plot.element.hidden = true;
    compareHost.setAttribute('aria-labelledby', viewTabIds.compare);
    outBody.append(log.element, plot.element, compareHost);
    if (howTo) {
      addLocalPanel(viewTabIds.local);
      localPanel.hidden = true;
    }
    if (repl) outPane.append(repl.element);
    setWrap(preferences.get('wrap', false));
    let readyLabel = '';
    if (runtime.state === 'ready') readyLabel = 'Ready';
    else if (runtime.state === 'booting') readyLabel = 'Loading Python';
    setReadout('quiet', readyLabel);
    showIdleNote();
    runButton.addEventListener('click', run);
    stopButton.addEventListener('click', stop);
    copyOutput.addEventListener('click', async () => {
      const done = await copyText(log.text());
      copyOutput.replaceChildren(icon(done ? 'check' : 'copy'));
      announce(done ? 'Output copied.' : 'The output was not copied.');
      setTimeout(() => copyOutput.replaceChildren(icon('copy')), FEEDBACK);
    });
  }

  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && codeHost.contains(event.target)) {
      event.stopPropagation();
      return;
    }
    if (event.defaultPrevented || event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    run();
  });

  const onPageHide = () => flushSaves();
  window.addEventListener('pagehide', onPageHide);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(applyMode) : null;
  if (observer) observer.observe(root);

  applyMode();
  if (activeFile) selectFile(activeFile);
  incoming.then(code => {
    if (!destroyed && code && code.name !== activeFile && fileOf(code.name)) selectFile(code.name);
  });
  for (const name of runNames) load(name).catch(() => {});

  return {
    destroy() {
      if (destroyed) return;
      flushSaves();
      destroyed = true;
      window.removeEventListener('pagehide', onPageHide);
      if (observer) observer.disconnect();
      stopClock();
      clearTimeout(compareTimer);
      clearTimeout(shareTimer);
      if (plotFrame) cancelAnimationFrame(plotFrame);
      if (runtime && (running || evaluating)) runtime.stop();
      if (compare) compare.destroy();
      tooltip.destroy();
      if (log) log.destroy();
      if (plot) plot.destroy();
      fileTabs.destroy();
      viewTabs.destroy();
      editor.destroy();
      root.remove();
    },
    tryCode(text) {
      if (local || destroyed) return;
      selectFile(SCRATCH);
      load(SCRATCH).then(() => {
        if (destroyed) return;
        flushSaves();
        const previous = examples.has(SCRATCH) ? examples.get(SCRATCH).previous : editor.text(SCRATCH);
        examples.set(SCRATCH, { previous, text });
        editor.replace(SCRATCH, text);
        renderNotice();
        renderStatus();
        if (!running && !evaluating) run();
      }, () => {});
    },
    focus() {
      if (matchMedia('(pointer: coarse)').matches) return;
      if (loadState.get(activeFile) === 'ready') editor.focus();
      else focusWanted = true;
    },
    status(event) {
      if (destroyed || local || !event) return;
      if (event.phase === 'ready') {
        if (!pythonSeen) {
          pythonSeen = true;
          preferences.set('python', true);
        }
        if (!running) {
          if (!hasRun) setReadout('quiet', 'Ready');
          showIdleNote();
        }
      } else if (event.phase === 'runtime') {
        if (running) setReadout('busy', 'Loading Python', readoutTime.textContent);
        else if (!hasRun) setReadout('quiet', 'Loading Python');
        showIdleNote();
      } else if (event.phase === 'packages') {
        if (!running) return;
        const loading = 'Loading ' + (event.detail || 'packages');
        setReadout('busy', loading, readoutTime.textContent);
        log.setNote(prose(loading + '.', 'pg-prose.pg-prose--soft'));
      } else if (event.phase === 'running') {
        if (!running) return;
        setReadout('busy', 'Running');
        startClock();
        if (runTarget === lessonEntry && lesson.run.seconds >= 5) log.setNote(prose('This program runs for about ' + Math.round(lesson.run.seconds) + ' seconds. Output appears when the program prints it.', 'pg-prose.pg-prose--soft'));
        else log.setNote();
      } else if (event.phase === 'failed') {
        if (running) loadFailed = true;
        else failRuntime(event.detail || '');
      }
    },
  };
}
