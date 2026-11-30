import RUNNER from './runner.py';
import { createEngine } from './engine.js';

let engine = null;
let queue = Promise.resolve();

self.onmessage = event => {
  const message = event.data || {};
  if (!engine) {
    const indexURL = message.pyodideUrl;
    engine = createEngine({
      load: () => import(indexURL + 'pyodide.mjs').then(module => module.loadPyodide({ indexURL })),
      runner: RUNNER,
      post: data => self.postMessage(data),
    });
  }
  queue = queue.then(() => engine.handle(message)).catch(error => self.postMessage({ type: 'status', phase: 'failed', detail: String(error) }));
};
