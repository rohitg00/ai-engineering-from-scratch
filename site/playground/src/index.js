export { createRuntime } from './runtime/client.js';

export function mount(container, { lesson, loadFile, runtime, storage = null, layout = 'dock' }) {
  const root = document.createElement('section');
  root.className = 'pg';
  root.dataset.layout = layout;
  root.innerHTML =
    '<header class="pg-bar"><span class="pg-file"></span><span class="pg-status" role="status"></span>' +
    '<button type="button" class="pg-run">Run</button><button type="button" class="pg-stop" hidden>Stop</button></header>' +
    '<textarea class="pg-editor" spellcheck="false" aria-label="Code"></textarea>' +
    '<pre class="pg-console" aria-label="Output" tabindex="0"></pre>';
  container.appendChild(root);

  const editor = root.querySelector('.pg-editor');
  const output = root.querySelector('.pg-console');
  const status = root.querySelector('.pg-status');
  const runButton = root.querySelector('.pg-run');
  const stopButton = root.querySelector('.pg-stop');
  const texts = new Map();
  let destroyed = false;

  root.querySelector('.pg-file').textContent = lesson.entry || '';

  function setStatus(text) {
    status.textContent = text;
  }

  function append(stream, text) {
    const node = document.createElement('span');
    if (stream === 'stderr') node.className = 'pg-err';
    node.textContent = text;
    output.appendChild(node);
    output.scrollTop = output.scrollHeight;
  }

  const ready = Promise.all(lesson.files.filter(file => file.language === 'python').map(file =>
    loadFile(file.name).then(text => texts.set(file.name, text)),
  )).then(() => {
    if (destroyed) return;
    editor.value = texts.get(lesson.entry) || '';
    if (lesson.run.mode !== 'browser') {
      runButton.disabled = true;
      setStatus('Runs on your computer: ' + lesson.command);
    }
  });

  async function run() {
    if (!runtime || lesson.run.mode !== 'browser') return;
    await ready;
    texts.set(lesson.entry, editor.value);
    output.textContent = '';
    runButton.hidden = true;
    stopButton.hidden = false;
    const files = Array.from(texts, ([path, text]) => ({ path, text }));
    const result = await runtime.run({ lessonPath: lesson.path, files, entry: lesson.entry }, { onOutput: append });
    runButton.hidden = false;
    stopButton.hidden = true;
    setStatus(result.status === 'ok' ? 'Exit ' + result.exitCode + ' in ' + result.ms + ' ms' : result.status);
    root.dispatchEvent(new CustomEvent('playground:run', { bubbles: true, detail: { path: lesson.path, status: result.status, exitCode: result.exitCode, ms: result.ms } }));
  }

  runButton.addEventListener('click', run);
  stopButton.addEventListener('click', () => runtime && runtime.stop());

  return {
    destroy() {
      destroyed = true;
      if (runtime) runtime.stop();
      root.remove();
    },
    focus() {
      editor.focus();
    },
    status(event) {
      if (event.phase === 'runtime') setStatus('Loading Python');
      else if (event.phase === 'packages') setStatus('Loading ' + event.detail);
      else if (event.phase === 'running') setStatus('Running');
      else if (event.phase === 'failed') setStatus(event.detail || 'The runtime did not load');
    },
  };
}
