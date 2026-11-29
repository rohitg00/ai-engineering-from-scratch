import { EXIT_STOPPED, EXIT_TIMEOUT, failure, jspiSupported, timeoutError } from './engine.js';

const GRACE_MS = 2000;

function idleCallback(callback) {
  if (typeof requestIdleCallback === 'function') {
    const handle = requestIdleCallback(callback, { timeout: 3000 });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(callback, 500);
  return () => clearTimeout(handle);
}

function enoughMemory() {
  const memory = globalThis.navigator && globalThis.navigator.deviceMemory;
  return !(memory && memory < 4);
}

export function createRuntime({
  workerUrl,
  pyodideUrl,
  onStatus = () => {},
  createWorker = url => new Worker(url, { type: 'module' }),
  spare = enoughMemory(),
  idle = idleCallback,
  graceMs = GRACE_MS,
  now = () => performance.now(),
}) {
  let state = 'idle';
  let current = null;
  let standby = null;
  let active = null;
  let serial = 0;
  let packages = [];
  let cancelIdle = null;
  let disposed = false;
  let last = '';

  function emit(next, status) {
    const key = next + ' ' + status.phase + ' ' + (status.detail || '');
    if (key === last && status.ms === undefined) return;
    last = key;
    state = next;
    onStatus({ state, ...status });
  }

  function open() {
    const slot = { worker: createWorker(workerUrl), ready: false, failed: false, dead: false };
    slot.worker.onmessage = event => receive(slot, event.data || {});
    slot.worker.onerror = event => crashed(slot, event);
    slot.worker.postMessage({ type: 'boot', pyodideUrl, packages });
    return slot;
  }

  function status(message) {
    const { phase, detail, ms } = message;
    const event = { phase };
    if (detail !== undefined) event.detail = detail;
    if (ms !== undefined) event.ms = ms;
    if (phase === 'running') {
      if (!active || message.id !== active.id) return;
      active.started = now();
      if (active.limitMs > 0) active.timer = setTimeout(() => kill('timeout'), active.limitMs + graceMs);
      emit('running', event);
    } else if (phase === 'ready') {
      if (active) return;
      emit('ready', event);
      scheduleSpare();
    } else if (phase === 'failed') {
      emit('idle', event);
    } else {
      emit('booting', event);
    }
  }

  function receive(slot, message) {
    if (message.type === 'status') {
      if (message.phase === 'ready') {
        slot.ready = true;
        slot.failed = false;
      }
      if (message.phase === 'failed') slot.failed = true;
      if (slot === current) status(message);
      return;
    }
    if (slot !== current) return;
    if (message.type === 'fatal') {
      slot.dead = true;
      return;
    }
    if (!active || message.id !== active.id) return;
    if (message.type === 'out') {
      if (message.truncated) active.truncated = true;
      for (const [stream, text] of message.chunks) active.onOutput(stream === 2 ? 'stderr' : 'stdout', text);
    } else if (message.type === 'figure') {
      active.onFigure({ mime: message.mime, dataUrl: message.dataUrl });
    } else if (message.type === 'done') {
      if (message.packages && message.packages.length) packages = message.packages;
      const job = settle();
      if (slot.dead) {
        replace('failed');
      } else if (!slot.failed) {
        emit('ready', { phase: 'ready' });
        scheduleSpare();
      }
      job.resolve(message.result);
    }
  }

  function settle() {
    const job = active;
    active = null;
    clearTimeout(job.timer);
    return job;
  }

  function promote() {
    if (standby && !standby.failed) {
      current = standby;
      standby = null;
      return true;
    }
    if (standby) standby.worker.terminate();
    standby = null;
    return false;
  }

  function replace(phase) {
    current.worker.terminate();
    if (!promote()) current = open();
    emit(current.ready ? 'ready' : 'booting', { phase });
    if (current.ready) scheduleSpare();
  }

  function kill(kind) {
    const job = settle();
    replace('stopped');
    const ms = job.started ? Math.round(now() - job.started) : 0;
    if (kind === 'timeout') job.resolve({ status: 'timeout', exitCode: EXIT_TIMEOUT, ms, truncated: job.truncated, error: timeoutError(job.limitMs) });
    else job.resolve({ status: 'stopped', exitCode: EXIT_STOPPED, ms, truncated: job.truncated, error: null });
  }

  function crashed(slot, event) {
    if (event && event.preventDefault) event.preventDefault();
    slot.worker.terminate();
    if (slot === standby) standby = null;
    if (slot !== current) return;
    const job = active ? settle() : null;
    current = null;
    if (promote()) emit(current.ready ? 'ready' : 'booting', { phase: 'failed', detail: 'The Python runtime stopped.' });
    else emit('idle', { phase: 'failed', detail: 'The Python runtime stopped.' });
    if (job) job.resolve(failure('RuntimeError', 'The Python runtime stopped. Run the program again.'));
  }

  function scheduleSpare() {
    if (!spare || disposed || standby || cancelIdle || active || !current || !current.ready) return;
    cancelIdle = idle(() => {
      cancelIdle = null;
      if (!spare || disposed || standby || active || !current || !current.ready) return;
      standby = open();
    });
  }

  function ensure() {
    if (!current) {
      current = open();
      emit('booting', { phase: 'runtime' });
    } else if (current.failed) {
      current.failed = false;
      emit('booting', { phase: 'runtime' });
      return true;
    }
    return false;
  }

  function start(message, { onOutput = () => {}, onFigure = () => {}, limitMs = 0, outputLimit } = {}) {
    if (disposed) return Promise.resolve(failure('RuntimeError', 'The runtime was closed.'));
    if (active) kill('stopped');
    ensure();
    const id = ++serial;
    return new Promise(resolve => {
      active = { id, resolve, onOutput, onFigure, limitMs, truncated: false, started: 0, timer: null };
      current.worker.postMessage({ ...message, id, pyodideUrl, limitMs, outputLimit });
    });
  }

  return {
    get state() {
      return state;
    },
    get jspi() {
      return jspiSupported;
    },
    warm() {
      if (disposed) return;
      if (ensure()) current.worker.postMessage({ type: 'boot', pyodideUrl, packages });
    },
    run({ lessonPath, files, entry }, options) {
      return start({ type: 'run', lessonPath, files, entry }, options);
    },
    evaluate(source, options) {
      return start({ type: 'eval', source }, options);
    },
    stop() {
      if (active) kill('stopped');
    },
    dispose() {
      disposed = true;
      if (cancelIdle) cancelIdle();
      cancelIdle = null;
      const job = active ? settle() : null;
      for (const slot of [current, standby]) if (slot) slot.worker.terminate();
      current = standby = null;
      state = 'idle';
      if (job) job.resolve({ status: 'stopped', exitCode: EXIT_STOPPED, ms: 0, truncated: job.truncated, error: null });
    },
  };
}
