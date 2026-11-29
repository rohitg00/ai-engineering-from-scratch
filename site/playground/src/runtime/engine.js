export const ROOT = '/repo';
export const OUTPUT_LIMIT = 2_000_000;
export const EXIT_STOPPED = 130;
export const EXIT_TIMEOUT = 124;

const HOME = '/home/pyodide/playground';
const FLUSH_MS = 33;
const FLUSH_CHARS = 8192;
const CHECK_EVERY = 16;
const REPEAT_INTERRUPT_MS = 500;
const SIGINT = 2;

export function lessonDirectory(lessonPath) {
  return ROOT + '/' + String(lessonPath).replace(/^\/+|\/+$/g, '') + '/code';
}

export function resolveFile(directory, path) {
  const parts = directory.split('/');
  for (const part of String(path).split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  const target = parts.join('/');
  if (!target.startsWith(ROOT + '/')) throw new Error('The file ' + path + ' is outside the lesson folder.');
  return target;
}

export function secondsText(ms) {
  if (ms < 1000) return Math.round(ms) + ' milliseconds';
  const seconds = Math.round(ms / 100) / 10;
  return seconds + (seconds === 1 ? ' second' : ' seconds');
}

export function timeoutError(limitMs, file = '', line = 0, traceback = '') {
  const where = file ? ' at ' + file + ' line ' + line : '';
  return { type: 'Timeout', message: 'The program ran for more than ' + secondsText(limitMs) + ', so it was stopped' + where + '.', file, line, traceback, reason: 'timeout', hint: null };
}

export function failure(type, message) {
  return { status: 'error', exitCode: 1, ms: 0, truncated: false, error: { type, message, file: '', line: 0, traceback: '', reason: null, hint: null } };
}

const CRASHED = 'The Python runtime stopped working. The next run starts a new one.';

// Pyodide calls through a JavaScript trampoline on iOS, and JSPI cannot suspend across one.
const IOS = typeof navigator === 'object' && /iPad|iPhone|iPod/.test(navigator.userAgent || '');

export const jspiSupported = !IOS && typeof WebAssembly === 'object' && ('Suspending' in WebAssembly || 'Suspender' in WebAssembly);

function removeTree(fs, path) {
  if (!fs.analyzePath(path).exists) return;
  for (const name of fs.readdir(path)) {
    if (name === '.' || name === '..') continue;
    const child = path + '/' + name;
    if (fs.isDir(fs.lstat(child).mode)) removeTree(fs, child);
    else fs.unlink(child);
  }
  fs.rmdir(path);
}

function writeTree(fs, directory, files) {
  fs.chdir(HOME);
  removeTree(fs, ROOT);
  fs.mkdirTree(directory);
  fs.mkdirTree(directory.slice(0, -'/code'.length) + '/outputs');
  for (const file of files) {
    const target = resolveFile(directory, file.path);
    fs.mkdirTree(target.slice(0, target.lastIndexOf('/')));
    fs.writeFile(target, file.text);
  }
}

function errorText(error) {
  if (error && error.message) return String(error.message);
  if (error && error.errno !== undefined) return 'File system error ' + error.errno + '.';
  return String(error);
}

export function createEngine({ load, runner, post, now = () => performance.now() }) {
  let booting = null;
  let job = null;
  let dead = false;
  let ticks = 0;
  let watch = () => {};

  const interruptHook = {
    get 0() {
      if (!job || ++ticks % CHECK_EVERY) return 0;
      return job.tick();
    },
    set 0(value) {},
  };

  function createJob({ id, limitMs = 0, outputLimit = OUTPUT_LIMIT }) {
    const decoders = { 1: new TextDecoder(), 2: new TextDecoder() };
    let pending = [];
    let size = 0;
    let total = 0;
    let last = -Infinity;
    let truncated = false;
    let told = false;
    let deadline = 0;
    let interrupted = false;
    let watching = false;

    function rewatch() {
      const needed = deadline > 0 || pending.length > 0;
      if (needed === watching) return;
      watching = needed;
      watch(needed);
    }

    function flush() {
      if (!pending.length && (told || !truncated)) return;
      const message = { type: 'out', id, chunks: pending };
      if (truncated && !told) message.truncated = told = true;
      post(message);
      pending = [];
      size = 0;
      last = now();
      rewatch();
    }

    function push(stream, text, always = false) {
      if (!text) return;
      if (!always) {
        const room = outputLimit - total;
        if (text.length > room) {
          truncated = true;
          text = text.slice(0, Math.max(room, 0));
        }
        total += text.length;
        if (!text) return flush();
      }
      const tail = pending[pending.length - 1];
      if (tail && tail[0] === stream) tail[1] += text;
      else pending.push([stream, text]);
      size += text.length;
      if (size >= FLUSH_CHARS || now() - last >= FLUSH_MS) flush();
      else rewatch();
    }

    return {
      id,
      push,
      flush,
      write(stream, buffer) {
        push(stream, decoders[stream].decode(buffer, { stream: true }));
      },
      start() {
        if (limitMs > 0) deadline = now() + limitMs;
        rewatch();
      },
      tick() {
        const time = now();
        if (pending.length && time - last >= FLUSH_MS) flush();
        if (!deadline || time < deadline) return 0;
        interrupted = true;
        deadline = time + REPEAT_INTERRUPT_MS;
        return SIGINT;
      },
      finish() {
        push(1, decoders[1].decode());
        push(2, decoders[2].decode());
        deadline = 0;
        rewatch();
      },
      get truncated() {
        return truncated;
      },
      get interrupted() {
        return interrupted;
      },
    };
  }

  function sink(stream) {
    return {
      write(buffer) {
        if (job) job.write(stream, buffer);
        return buffer.length;
      },
    };
  }

  function boot(packages = []) {
    if (booting) return booting;
    const started = now();
    post({ type: 'status', phase: 'runtime' });
    booting = (async () => {
      const pyodide = await load();
      pyodide.setStdout(sink(1));
      pyodide.setStderr(sink(2));
      pyodide.setStdin({ error: true });
      pyodide.FS.mkdirTree(HOME);
      pyodide.FS.writeFile(HOME + '/playground_runner.py', runner);
      pyodide.runPython('import sys\nsys.path.insert(0, "' + HOME + '")\nimport playground_runner');
      const api = pyodide.pyimport('playground_runner');
      api.figure_sink = (mime, dataUrl, name) => {
        if (!job) return;
        job.flush();
        post({ type: 'figure', id: job.id, mime, dataUrl, name });
      };
      watch = on => pyodide.setInterruptBuffer(on ? interruptHook : undefined);
      if (packages.length) await pyodide.loadPackage(packages, { messageCallback() {}, errorCallback() {} }).catch(() => {});
      post({ type: 'status', phase: 'ready', ms: Math.round(now() - started) });
      return { pyodide, run: api.run, evaluate: api.evaluate, findImports: pyodide.pyimport('pyodide.code').find_imports };
    })();
    booting.catch(() => {
      booting = null;
    });
    return booting;
  }

  function importsOf(runtime, source) {
    let found = null;
    try {
      found = runtime.findImports(source);
      return found.toJs();
    } catch (_) {
      return [];
    } finally {
      if (found) found.destroy();
    }
  }

  async function loadImports(runtime, sources) {
    const names = [...new Set(sources.flatMap(source => importsOf(runtime, source)))];
    if (!names.length) return;
    try {
      await runtime.pyodide.loadPackagesFromImports(names.map(name => 'import ' + name).join('\n'), {
        messageCallback(text) {
          const match = /^Loading (.+)$/.exec(text);
          if (match) post({ type: 'status', phase: 'packages', detail: match[1] });
        },
        errorCallback() {},
      });
    } catch (error) {
      throw staged('LoadError', 'A Python package did not download. Check the network connection and try again.', error);
    }
  }

  function staged(type, text, error) {
    return { staged: failure(type, text + ' ' + errorText(error)) };
  }

  function call(fn, ...args) {
    return jspiSupported ? fn.callPromising(...args) : fn(...args);
  }

  async function execute(message, invoke) {
    const current = createJob(message);
    job = current;
    post({ type: 'status', phase: 'running', id: message.id });
    const started = now();
    current.start();
    let result;
    try {
      result = JSON.parse(await invoke());
    } catch (error) {
      if (error && error.pyodide_fatal_error) {
        dead = true;
        post({ type: 'fatal' });
      }
      result = failure('RuntimeError', dead ? CRASHED : errorText(error));
    }
    current.finish();
    if (current.interrupted && message.limitMs > 0) {
      const error = result.error || {};
      result = { status: 'timeout', exitCode: EXIT_TIMEOUT, error: timeoutError(message.limitMs, error.file, error.line, error.traceback) };
      current.push(2, '\n' + result.error.message + '\n', true);
    } else if (result.error && result.error.traceback) {
      current.push(2, result.error.traceback, true);
    }
    current.flush();
    job = null;
    result.ms = Math.round(now() - started);
    result.truncated = current.truncated;
    return result;
  }

  async function run(message) {
    const runtime = await boot();
    const directory = lessonDirectory(message.lessonPath);
    const files = message.files || [];
    try {
      writeTree(runtime.pyodide.FS, directory, files);
    } catch (error) {
      throw staged('FileError', 'The lesson files could not be written.', error);
    }
    await loadImports(runtime, files.filter(file => file.path.endsWith('.py') && typeof file.text === 'string').map(file => file.text));
    return execute(message, () => call(runtime.run, directory, message.entry));
  }

  async function evaluate(message) {
    const runtime = await boot();
    await loadImports(runtime, [message.source]);
    return execute(message, () => call(runtime.evaluate, message.source));
  }

  async function handle(message) {
    if (message.type === 'boot') {
      await boot(message.packages || []).catch(error => post({ type: 'status', phase: 'failed', detail: errorText(error) }));
      return;
    }
    if (message.type !== 'run' && message.type !== 'eval') return;
    let result;
    if (dead) {
      result = failure('RuntimeError', CRASHED);
    } else {
      try {
        result = await (message.type === 'run' ? run(message) : evaluate(message));
      } catch (error) {
        if (error && error.staged) {
          result = error.staged;
        } else {
          post({ type: 'status', phase: 'failed', detail: errorText(error) });
          result = failure('LoadError', 'Python did not load. Check the network connection and try again. ' + errorText(error));
        }
      }
    }
    const runtime = booting && (await booting.catch(() => null));
    post({ type: 'done', id: message.id, result, packages: runtime ? Object.keys(runtime.pyodide.loadedPackages) : [] });
  }

  return { handle };
}
