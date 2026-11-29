import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createRuntime } from '../../site/playground/src/runtime/client.js';
import { createEngine } from '../../site/playground/src/runtime/engine.js';

const require = createRequire(import.meta.url);
export const REPO_ROOT = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const PYODIDE_VERSION = require('pyodide/package.json').version;
export const PACKAGE_CACHE = process.env.PYODIDE_PACKAGE_CACHE || path.join(os.homedir(), '.cache', 'pyodide-packages', PYODIDE_VERSION);
const RUNNER = path.join(REPO_ROOT, 'site', 'playground', 'src', 'runtime', 'runner.py');
const PACKAGE_CDN = 'https://cdn.jsdelivr.net/pyodide/';

function onlyPackageDownloads(fetch) {
  return (input, init) => {
    const url = String((input && input.url) || input);
    return url.startsWith(PACKAGE_CDN) ? fetch(input, init) : Promise.reject(new TypeError('fetch failed'));
  };
}

if (!isMainThread && workerData && workerData.playgroundHost) {
  globalThis.fetch = onlyPackageDownloads(globalThis.fetch);
  const { loadPyodide } = await import('pyodide');
  const engine = createEngine({
    load: () => loadPyodide({ packageCacheDir: workerData.packageCache }),
    runner: fs.readFileSync(RUNNER, 'utf8'),
    post: message => parentPort.postMessage(message),
  });
  let queue = Promise.resolve();
  parentPort.on('message', message => {
    queue = queue.then(() => engine.handle(message)).catch(error => parentPort.postMessage({ type: 'status', phase: 'failed', detail: String(error) }));
  });
}

function createNodeWorker(packageCache) {
  fs.mkdirSync(packageCache, { recursive: true });
  const worker = new Worker(new URL(import.meta.url), { workerData: { playgroundHost: true, packageCache } });
  const adapter = {
    onmessage: null,
    onerror: null,
    postMessage: message => worker.postMessage(message),
    terminate: () => worker.terminate(),
  };
  worker.on('message', data => adapter.onmessage && adapter.onmessage({ data }));
  worker.on('error', error => adapter.onerror && adapter.onerror({ message: error.message }));
  return adapter;
}

export function createNodeRuntime({ packageCache = PACKAGE_CACHE, ...options } = {}) {
  return createRuntime({ workerUrl: 'node', pyodideUrl: '', spare: false, createWorker: () => createNodeWorker(packageCache), ...options });
}
