export function createRuntime({ workerUrl, pyodideUrl, onStatus = () => {}, createWorker = url => new Worker(url, { type: 'module' }) }) {
  let worker = null;
  let state = 'idle';
  let active = null;
  let serial = 0;

  function setState(next, status) {
    state = next;
    onStatus({ state, ...status });
  }

  function handle(event) {
    const message = event.data || {};
    if (message.type === 'status') {
      if (message.phase === 'ready') setState(active ? 'running' : 'ready', message);
      else if (message.phase === 'failed') setState('idle', message);
      else if (message.phase === 'running') setState('running', message);
      else setState('booting', message);
      return;
    }
    if (!active || message.id !== active.id) return;
    if (message.type === 'out') {
      for (const chunk of message.chunks) active.onOutput(chunk[0] === 2 ? 'stderr' : 'stdout', chunk[1]);
      return;
    }
    if (message.type === 'done') {
      const finished = active;
      active = null;
      setState('ready', { phase: 'ready' });
      finished.resolve(message.result);
    }
  }

  function ensure() {
    if (worker) return worker;
    worker = createWorker(workerUrl);
    worker.onmessage = handle;
    worker.onerror = event => {
      const finished = active;
      active = null;
      discard();
      setState('idle', { phase: 'failed', detail: String(event && event.message || 'The runtime stopped.') });
      if (finished) finished.resolve({ status: 'error', exitCode: 1, ms: 0, truncated: false, error: { type: 'RuntimeError', message: 'The runtime stopped.', file: '', line: 0, traceback: '' } });
    };
    return worker;
  }

  function discard() {
    if (!worker) return;
    worker.terminate();
    worker = null;
  }

  return {
    get state() {
      return state;
    },
    warm() {
      if (state !== 'idle') return;
      setState('booting', { phase: 'runtime' });
      ensure().postMessage({ type: 'boot', pyodideUrl });
    },
    run({ lessonPath, files, entry }, { onOutput = () => {} } = {}) {
      if (active) this.stop();
      const id = ++serial;
      return new Promise(resolve => {
        active = { id, resolve, onOutput };
        if (state === 'idle') setState('booting', { phase: 'runtime' });
        ensure().postMessage({ type: 'run', id, pyodideUrl, lessonPath, files, entry });
      });
    },
    stop() {
      if (!active) return;
      const finished = active;
      active = null;
      discard();
      setState('idle', { phase: 'stopped' });
      finished.resolve({ status: 'stopped', exitCode: 130, ms: 0, truncated: false, error: null });
    },
    dispose() {
      active = null;
      discard();
      state = 'idle';
    },
  };
}
