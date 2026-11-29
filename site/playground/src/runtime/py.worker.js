import RUNNER from './runner.py';

const ROOT = '/repo';
const FLUSH_MS = 33;
const FLUSH_CHARS = 8192;
const OUTPUT_LIMIT = 2_000_000;

let booting = null;
let job = null;

function post(message) {
  self.postMessage(message);
}

function createSink(stream) {
  const decoder = new TextDecoder();
  return {
    write(buffer) {
      if (job) job.push(stream, decoder.decode(buffer, { stream: true }));
      return buffer.length;
    },
  };
}

function createJob(id) {
  let pending = [];
  let size = 0;
  let total = 0;
  let last = performance.now();
  let truncated = false;
  function flush() {
    if (!pending.length) return;
    post({ type: 'out', id, chunks: pending });
    pending = [];
    size = 0;
    last = performance.now();
  }
  return {
    get truncated() {
      return truncated;
    },
    push(stream, text) {
      if (!text) return;
      if (total >= OUTPUT_LIMIT) {
        truncated = true;
        return;
      }
      total += text.length;
      const tail = pending[pending.length - 1];
      if (tail && tail[0] === stream) tail[1] += text;
      else pending.push([stream, text]);
      size += text.length;
      if (size >= FLUSH_CHARS || performance.now() - last >= FLUSH_MS) flush();
    },
    flush,
  };
}

function boot(pyodideUrl) {
  if (booting) return booting;
  const started = performance.now();
  post({ type: 'status', phase: 'runtime' });
  booting = import(pyodideUrl + 'pyodide.mjs')
    .then(module => module.loadPyodide({ indexURL: pyodideUrl }))
    .then(pyodide => {
      pyodide.setStdout(createSink(1));
      pyodide.setStderr(createSink(2));
      pyodide.setStdin({ error: true });
      pyodide.FS.mkdirTree('/home/pyodide/playground');
      pyodide.FS.writeFile('/home/pyodide/playground/playground_runner.py', RUNNER);
      pyodide.runPython('import sys\nsys.path.insert(0, "/home/pyodide/playground")\nimport playground_runner');
      post({ type: 'status', phase: 'ready', ms: Math.round(performance.now() - started) });
      return pyodide;
    });
  booting.catch(() => {
    booting = null;
  });
  return booting;
}

function resetTree(pyodide, directory) {
  const fs = pyodide.FS;
  if (fs.analyzePath(ROOT).exists) {
    pyodide.runPython('import shutil\nshutil.rmtree("' + ROOT + '", ignore_errors=True)');
  }
  fs.mkdirTree(directory);
  fs.mkdirTree(directory.replace(/\/code$/, '/outputs'));
}

async function run(message) {
  const pyodide = await boot(message.pyodideUrl);
  const directory = ROOT + '/' + message.lessonPath + '/code';
  resetTree(pyodide, directory);
  let sources = '';
  for (const file of message.files) {
    const target = directory + '/' + file.path;
    pyodide.FS.mkdirTree(target.slice(0, target.lastIndexOf('/')));
    pyodide.FS.writeFile(target, file.text);
    if (file.path.endsWith('.py')) sources += file.text + '\n';
  }
  await pyodide.loadPackagesFromImports(sources, {
    messageCallback(text) {
      const match = /^Loading (.+)$/.exec(text);
      if (match) post({ type: 'status', phase: 'packages', detail: match[1] });
    },
    errorCallback() {},
  });
  job = createJob(message.id);
  post({ type: 'status', phase: 'running' });
  const started = performance.now();
  let result;
  try {
    const runner = pyodide.pyimport('playground_runner');
    result = JSON.parse(runner.run(directory, message.entry));
    runner.destroy();
  } catch (failure) {
    result = { status: 'error', exitCode: 1, error: { type: 'RuntimeError', message: String(failure && failure.message || failure), file: '', line: 0, traceback: '' } };
  }
  job.flush();
  result.ms = Math.round(performance.now() - started);
  result.truncated = job.truncated;
  job = null;
  return result;
}

self.onmessage = event => {
  const message = event.data || {};
  if (message.type === 'boot') {
    boot(message.pyodideUrl).catch(failure => {
      post({ type: 'status', phase: 'failed', detail: String(failure && failure.message || failure) });
    });
    return;
  }
  if (message.type !== 'run') return;
  run(message).then(
    result => post({ type: 'done', id: message.id, result }),
    failure => {
      post({ type: 'status', phase: 'failed', detail: String(failure && failure.message || failure) });
      post({ type: 'done', id: message.id, result: { status: 'error', exitCode: 1, ms: 0, truncated: false, error: { type: 'LoadError', message: String(failure && failure.message || failure), file: '', line: 0, traceback: '' } } });
    },
  );
};
