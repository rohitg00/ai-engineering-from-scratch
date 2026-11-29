import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.LAB_ROOT || '/tmp/aiefs-landscape';
const LIMIT_MS = Number(process.env.LAB_LIMIT_MS || 30000);
const POOL = Number(process.env.LAB_POOL || 6);

const RUNNER = `
import sys, os, runpy
def __lab_run(directory, entry):
    old_cwd = os.getcwd()
    old_path = list(sys.path)
    old_argv = list(sys.argv)
    before = set(sys.modules)
    os.chdir(directory)
    sys.path.insert(0, directory)
    sys.argv = [entry]
    try:
        runpy.run_path(entry, run_name="__main__")
        return "ok"
    except SystemExit as error:
        return "ok" if error.code in (None, 0) else "exit:" + str(error.code)
    finally:
        os.chdir(old_cwd)
        sys.path[:] = old_path
        sys.argv[:] = old_argv
        for name in set(sys.modules) - before:
            module = sys.modules.get(name)
            origin = getattr(module, "__file__", None) or ""
            if origin.startswith(directory):
                del sys.modules[name]
`;

if (!isMainThread) {
  const { loadPyodide } = await import('pyodide');
  let out = '';
  let bytes = 0;
  const sink = text => {
    bytes += text.length + 1;
    if (out.length < 4000) out += text + '\n';
  };
  const pyodide = await loadPyodide({ stdout: sink, stderr: sink });
  pyodide.setStdin({ error: true });
  pyodide.runPython(RUNNER);
  let serial = 0;
  parentPort.postMessage({ type: 'ready' });
  parentPort.on('message', async job => {
    out = '';
    bytes = 0;
    const dir = `/lab/${++serial}`;
    const started = Date.now();
    let status = 'ok';
    let error = '';
    let loadMs = 0;
    try {
      pyodide.FS.mkdirTree(dir);
      let sources = '';
      for (const file of job.files) {
        const target = `${dir}/${file.name}`;
        pyodide.FS.mkdirTree(path.posix.dirname(target));
        const data = fs.readFileSync(file.abs);
        pyodide.FS.writeFile(target, data);
        if (file.name.endsWith('.py')) sources += data.toString('utf8') + '\n';
      }
      const loadStarted = Date.now();
      await pyodide.loadPackagesFromImports(sources, { messageCallback() {}, errorCallback() {} });
      loadMs = Date.now() - loadStarted;
      parentPort.postMessage({ type: 'exec', id: job.id });
      const run = pyodide.globals.get('__lab_run');
      status = run(dir, job.entry);
      run.destroy();
    } catch (failure) {
      status = 'error';
      const text = String(failure && failure.message || failure).trim().split('\n');
      error = text[text.length - 1].slice(0, 300);
    }
    parentPort.postMessage({ type: 'done', id: job.id, status, error, ms: Date.now() - started - loadMs, loadMs, bytes, tail: out.slice(-600) });
  });
} else {
  const inventory = JSON.parse(fs.readFileSync(process.env.LAB_INV || '/tmp/claude/inv2.json', 'utf8'));
  const only = process.env.LAB_ONLY ? new RegExp(process.env.LAB_ONLY) : null;
  const jobs = [];
  for (const lesson of inventory) {
    if (lesson.tier !== 'py-stdlib' && lesson.tier !== 'py-pyodide') continue;
    const id = `${lesson.phase}/${lesson.lesson}`;
    if (only && !only.test(id)) continue;
    const codeDir = path.join(ROOT, 'phases', lesson.phase, lesson.lesson, 'code');
    const pys = lesson.files.filter(name => name.endsWith('.py') && !name.includes('/'));
    const entry = pys.includes('main.py') ? 'main.py' : pys.length === 1 ? pys[0] : null;
    if (!entry) {
      jobs.push({ id, skip: 'no-entry' });
      continue;
    }
    const files = lesson.files
      .map(name => ({ name: name.split(path.sep).join('/'), abs: path.join(codeDir, name) }))
      .filter(file => fs.statSync(file.abs).size < 2_000_000);
    jobs.push({ id, entry, files, tier: lesson.tier });
  }
  const results = [];
  const queue = jobs.filter(job => !job.skip);
  for (const job of jobs) if (job.skip) results.push({ id: job.id, status: 'skip', error: job.skip });
  let active = 0;
  const self = fileURLToPath(import.meta.url);

  function spawn() {
    const worker = new Worker(self, { workerData: {} });
    let current = null;
    let timer = null;
    const next = () => {
      current = queue.shift();
      if (!current) {
        worker.terminate();
        active -= 1;
        if (!active) finish();
        return;
      }
      timer = setTimeout(() => {
        results.push({ id: current.id, tier: current.tier, status: 'timeout', ms: LIMIT_MS });
        worker.terminate();
        active -= 1;
        active += 1;
        spawn();
      }, LIMIT_MS + 60000);
      worker.postMessage(current);
    };
    worker.on('message', message => {
      if (message.type === 'ready') next();
      else if (message.type === 'exec') {
        clearTimeout(timer);
        timer = setTimeout(() => {
          results.push({ id: current.id, tier: current.tier, status: 'timeout', ms: LIMIT_MS });
          worker.terminate();
          spawn();
        }, LIMIT_MS);
      } else if (message.type === 'done') {
        clearTimeout(timer);
        results.push({ ...message, tier: current.tier, type: undefined });
        if (results.length % 40 === 0) process.stderr.write(`${results.length}/${jobs.length}\n`);
        next();
      }
    });
    worker.on('error', failure => {
      clearTimeout(timer);
      if (current) results.push({ id: current.id, tier: current.tier, status: 'crash', error: String(failure.message).slice(0, 200) });
      spawn();
    });
  }

  function finish() {
    results.sort((a, b) => a.id.localeCompare(b.id));
    fs.writeFileSync(process.env.LAB_OUT || '/tmp/claude/labspike/results.json', JSON.stringify(results, null, 1));
    const count = {};
    for (const result of results) count[result.status.split(':')[0]] = (count[result.status.split(':')[0]] || 0) + 1;
    console.log(JSON.stringify({ total: results.length, count }));
    process.exit(0);
  }

  active = Math.min(POOL, queue.length);
  for (let i = 0; i < active; i++) spawn();
}
