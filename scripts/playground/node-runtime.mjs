import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..');
export const RUNTIME_DIR = path.join(REPO_ROOT, 'site', 'playground', 'src', 'runtime');
const require = createRequire(import.meta.url);
export const PYODIDE_VERSION = require('pyodide/package.json').version;
export const PACKAGE_CACHE = process.env.PYODIDE_PACKAGE_CACHE || path.join(os.homedir(), '.cache', 'pyodide-packages', PYODIDE_VERSION);

const PACKAGE_CDN = 'https://cdn.jsdelivr.net/pyodide/';

function onlyPackageDownloads(fetch) {
  return (input, init) => {
    const url = String((input && input.url) || input);
    return url.startsWith(PACKAGE_CDN) ? fetch(input, init) : Promise.reject(new TypeError('fetch failed'));
  };
}

if (!isMainThread && workerData && workerData.playgroundHost) {
  globalThis.fetch = onlyPackageDownloads(globalThis.fetch);
  const { createEngine } = await import(pathToFileURL(path.join(RUNTIME_DIR, 'engine.js')).href);
  const { loadPyodide } = await import('pyodide');
  const engine = createEngine({
    load: () => loadPyodide({ packageCacheDir: workerData.packageCache }),
    runner: fs.readFileSync(path.join(RUNTIME_DIR, 'runner.py'), 'utf8'),
    post: message => parentPort.postMessage(message),
  });
  let queue = Promise.resolve();
  parentPort.on('message', message => {
    queue = queue.then(() => engine.handle(message)).catch(error => parentPort.postMessage({ type: 'status', phase: 'failed', detail: String(error) }));
  });
}

export function createNodeWorker({ packageCache = PACKAGE_CACHE } = {}) {
  fs.mkdirSync(packageCache, { recursive: true });
  const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { playgroundHost: true, packageCache } });
  const adapter = {
    onmessage: null,
    onerror: null,
    postMessage: message => worker.postMessage(message),
    terminate: () => {
      worker.terminate();
    },
  };
  worker.on('message', data => adapter.onmessage && adapter.onmessage({ data }));
  worker.on('error', error => adapter.onerror && adapter.onerror({ message: error.message }));
  return adapter;
}

export async function createNodeRuntime(options = {}) {
  const { createRuntime } = await import(pathToFileURL(path.join(RUNTIME_DIR, 'client.js')).href);
  const { packageCache, ...rest } = options;
  return createRuntime({ workerUrl: 'node', pyodideUrl: '', spare: false, createWorker: () => createNodeWorker({ packageCache }), ...rest });
}
