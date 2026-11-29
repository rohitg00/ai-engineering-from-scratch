import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createNodeRuntime } from '../scripts/playground/node-runtime.mjs';
import { jspiSupported } from './playground/src/runtime/engine.js';

let runtime;

before(async () => {
  runtime = createNodeRuntime();
});

after(() => runtime.dispose());

function lesson(files, lessonPath = 'phases/99-tests/01-sample') {
  return { lessonPath, files: Object.entries(files).map(([path, text]) => ({ path, text })), entry: 'main.py' };
}

async function run(files, options = {}, lessonPath) {
  const output = { stdout: '', stderr: '', chunks: [], figures: [] };
  const started = performance.now();
  const result = await runtime.run(lesson(files, lessonPath), {
    ...options,
    onOutput: (stream, text) => {
      output[stream] += text;
      output.chunks.push([Math.round(performance.now() - started), stream, text]);
    },
    onFigure: figure => output.figures.push(figure),
  });
  return { result, ...output };
}

async function evaluate(source) {
  const output = { stdout: '', stderr: '' };
  const result = await runtime.evaluate(source, { onOutput: (stream, text) => (output[stream] += text) });
  return { result, ...output };
}

test('a runtime error comes back with the lesson file, line and a short traceback', async () => {
  const { result, stderr } = await run({ 'main.py': 'def ratio(a, b):\n    return a / b\n\nratio(1, 0)\n' });
  assert.equal(result.status, 'error');
  assert.equal(result.exitCode, 1);
  assert.equal(result.error.type, 'ZeroDivisionError');
  assert.equal(result.error.message, 'division by zero');
  assert.equal(result.error.file, 'main.py');
  assert.equal(result.error.line, 2);
  assert.match(result.error.traceback, /File "main.py", line 4, in <module>/);
  assert.match(result.error.traceback, /File "main.py", line 2, in ratio/);
  assert.doesNotMatch(result.error.traceback, /\/repo|playground_runner/);
  assert.equal(stderr, result.error.traceback);
});

test('an error raised in an imported lesson module points at that module', async () => {
  const { result } = await run({ 'main.py': 'import helper\nhelper.fail()\n', 'helper.py': 'def fail():\n    raise ValueError("bad value")\n' });
  assert.equal(result.error.type, 'ValueError');
  assert.equal(result.error.file, 'helper.py');
  assert.equal(result.error.line, 2);
});

test('a syntax error reports the file and line, also inside an imported module', async () => {
  const own = await run({ 'main.py': 'print("ok")\nvalue = (1,\n' });
  assert.equal(own.result.error.type, 'SyntaxError');
  assert.equal(own.result.error.file, 'main.py');
  assert.equal(own.result.error.line, 2);
  assert.equal(own.stdout, '');
  const imported = await run({ 'main.py': 'import broken\n', 'broken.py': 'x = 1\ndef f(:\n    pass\n' });
  assert.equal(imported.result.error.type, 'SyntaxError');
  assert.equal(imported.result.error.file, 'broken.py');
  assert.equal(imported.result.error.line, 2);
});

test('SystemExit sets the exit code and keeps the status ok', async () => {
  assert.deepEqual([(await run({ 'main.py': 'import sys\nsys.exit()\n' })).result.exitCode], [0]);
  const three = await run({ 'main.py': 'import sys\nprint("before")\nsys.exit(3)\nprint("after")\n' });
  assert.equal(three.result.status, 'ok');
  assert.equal(three.result.exitCode, 3);
  assert.equal(three.stdout, 'before\n');
  const text = await run({ 'main.py': 'raise SystemExit("missing key")\n' });
  assert.equal(text.result.exitCode, 1);
  assert.equal(text.stderr, 'missing key\n');
});

test('two lessons with the same module names run one after the other with clean state', async () => {
  const first = await run(
    { 'main.py': 'import os, sys\nimport helper\nprint(helper.NAME)\nos.chdir("/tmp")\nsys.argv.append("extra")\nsys.path.append("/leak")\nos.environ["LEAK"] = "1"\n', 'helper.py': 'NAME = "first"\n' },
    {},
    'phases/99-tests/01-first',
  );
  assert.equal(first.stdout, 'first\n');
  const second = await run(
    { 'main.py': 'import json, os, sys\nimport helper\nprint(helper.NAME)\nprint(json.dumps([os.getcwd(), sys.argv, sys.path[0], "/leak" in sys.path, "LEAK" in os.environ]))\n', 'helper.py': 'NAME = "second"\n' },
    {},
    'phases/99-tests/02-second',
  );
  assert.equal(second.result.status, 'ok');
  const [name, state] = second.stdout.trim().split('\n');
  assert.equal(name, 'second');
  assert.deepEqual(JSON.parse(state), ['/repo/phases/99-tests/02-second/code', ['main.py'], '/repo/phases/99-tests/02-second/code', false, false]);
  const edited = await run({ 'main.py': 'import helper\nprint(helper.NAME)\n', 'helper.py': 'NAME = "edited"\n' }, {}, 'phases/99-tests/01-first');
  assert.equal(edited.stdout, 'edited\n');
});

test('the outputs folder beside code exists and files from the last run are gone', async () => {
  const first = await run({ 'main.py': 'from pathlib import Path\nout = Path(__file__).resolve().parents[1] / "outputs"\nprint(out.is_dir())\n(out / "report.md").write_text("done")\nPath("scratch.txt").write_text("x")\n' });
  assert.equal(first.stdout, 'True\n');
  const second = await run({ 'main.py': 'import os\nprint(sorted(os.listdir(".")), os.listdir("../outputs"))\n' });
  assert.equal(second.stdout, "['main.py'] []\n");
});

test('support files land in subfolders, the outputs folder and sibling lessons, and bytes stay bytes', async () => {
  const code = [
    'import importlib.util, json',
    'spec = importlib.util.spec_from_file_location("helper", "../../02-other/code/helper.py")',
    'helper = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(helper)',
    'print(json.load(open("data/deep/points.json")), open("../outputs/report.txt").read().strip(), helper.VALUE)',
    'print(list(open("fixtures/blob.o", "rb").read()))',
    'print(open("../../02-other/outputs/taxonomy.json").read())',
    '',
  ].join('\n');
  const { result, stdout } = await run({
    'main.py': code,
    'data/deep/points.json': '[1, 2]',
    '../outputs/report.txt': 'ready\n',
    '../../02-other/code/helper.py': 'VALUE = 42\n',
    '../../02-other/outputs/taxonomy.json': '{"fixtures": []}',
    'fixtures/blob.o': new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0xff, 0x00, 0x80]),
  });
  assert.equal(result.status, 'ok', stdout);
  assert.equal(stdout, '[1, 2] ready 42\n[127, 69, 76, 70, 255, 0, 128]\n{"fixtures": []}\n');
  const escaped = await run({ 'main.py': 'print(1)\n', '../../../../../escape.txt': 'x' });
  assert.equal(escaped.result.error.type, 'FileError');
  assert.match(escaped.result.error.message, /The file \.\.\/\.\.\/\.\.\/\.\.\/\.\.\/escape\.txt is outside the lesson folder\./);
});

test('a support Python file that does not parse does not stop the packages of the lesson from loading', async () => {
  const { result, stdout } = await run({ 'main.py': 'import numpy\nprint(int(numpy.arange(3).sum()))\n', 'fixtures/broken.py': 'def broken(:\n' });
  assert.equal(result.status, 'ok', stdout);
  assert.equal(stdout, '3\n');
});

test('input() stops the program with a plain message', async () => {
  const { result, stdout, stderr } = await run({ 'main.py': 'name = input("Name: ")\nprint("hello", name)\n' });
  assert.equal(result.status, 'error');
  assert.equal(result.error.type, 'InputNotAvailable');
  assert.equal(result.error.message, 'input() is not available in the browser playground. Run this lesson on your computer to type input.');
  assert.equal(result.error.reason, 'input');
  assert.equal(result.error.line, 1);
  assert.equal(stdout, 'Name: ');
  assert.match(stderr, /^Traceback[\s\S]*InputNotAvailable: input\(\) is not available/);
  assert.doesNotMatch(stderr, /OSError/);
  const read = await run({ 'main.py': 'import sys\ntry:\n    data = sys.stdin.read()\nexcept Exception:\n    print("caught")\n' });
  assert.equal(read.result.error.type, 'InputNotAvailable');
  assert.equal(read.stdout, '');
});

test('evaluate runs in the namespace of the last run and prints bare expressions', async () => {
  const { result } = await run({ 'main.py': 'def double(x):\n    return 2 * x\n\nitems = [1, 2]\n' });
  assert.equal(result.status, 'ok');
  assert.equal((await evaluate('double(21)')).stdout, '42\n');
  assert.equal((await evaluate('items.append(3)\nlen(items)')).stdout, '3\n');
  assert.equal((await evaluate('for i in range(2):\n    print(i)\n')).stdout, '0\n1\n');
  assert.equal((await evaluate('total = sum(items)')).stdout, '');
  assert.equal((await evaluate('total')).stdout, '6\n');
  assert.equal((await evaluate('__name__, __file__.endswith("main.py")')).stdout, "('__main__', True)\n");
  const failing = await evaluate('double(None)');
  assert.equal(failing.result.status, 'error');
  assert.equal(failing.result.error.type, 'TypeError');
  assert.equal(failing.result.error.file, 'main.py');
  assert.equal(failing.result.error.line, 2);
  assert.match(failing.stderr, /File "<python-input-\d+>", line 1, in <module>/);
  const syntax = await evaluate('1 +');
  assert.equal(syntax.result.error.type, 'SyntaxError');
  assert.match(syntax.result.error.file, /^<python-input-\d+>$/);
  const missing = await evaluate('not_defined');
  assert.equal(missing.result.error.type, 'NameError');
  assert.equal(missing.result.error.line, 1);
});

test('output arrives while the program runs, also after a burst of lines', async () => {
  const code = 'import time\nfor i in range(20):\n    print("line", i)\nt = time.time()\nwhile time.time() - t < 1.2:\n    pass\nprint("end")\n';
  const { result, chunks, stdout } = await run({ 'main.py': code });
  assert.equal(result.status, 'ok');
  const lastBurst = chunks.find(([, , text]) => text.includes('line 19'));
  const end = chunks.find(([, , text]) => text.includes('end'));
  assert.ok(end[0] - lastBurst[0] >= 900, JSON.stringify(chunks.map(([ms]) => ms)));
  assert.equal(stdout, Array.from({ length: 20 }, (_, i) => 'line ' + i + '\n').join('') + 'end\n');
});

test('carriage returns reach the caller exactly as written', async () => {
  const { stdout } = await run({ 'main.py': 'import sys\nfor i in range(3):\n    print(f"\\rstep {i}", end="", flush=True)\nsys.stdout.write("\\r\\n")\n' });
  assert.equal(stdout, '\rstep 0\rstep 1\rstep 2\r\n');
});

test('limitMs stops a busy loop, says where it was, and keeps the namespace', async () => {
  const { result, stderr } = await run({ 'main.py': 'count = 0\nwhile True:\n    count += 1\n' }, { limitMs: 800 });
  assert.equal(result.status, 'timeout');
  assert.equal(result.exitCode, 124);
  assert.equal(result.error.type, 'Timeout');
  assert.equal(result.error.file, 'main.py');
  assert.ok([2, 3].includes(result.error.line));
  assert.match(result.error.message, /^The program ran for more than 800 milliseconds, so it was stopped at main.py line [23]\.$/);
  assert.equal(stderr, '\n' + result.error.message + '\n');
  assert.ok(result.ms < 3000);
  assert.equal((await evaluate('count > 0')).stdout, 'True\n');
});

test('the output cap sets truncated and keeps the program running', async () => {
  const { result, stdout } = await run({ 'main.py': 'for i in range(5000):\n    print("row", i)\nprint("done")\n' }, { outputLimit: 1000 });
  assert.equal(result.status, 'ok');
  assert.equal(result.truncated, true);
  assert.equal(stdout.length, 1000);
});

test('threads and processes fail with a plain hint, and os.system does not run', async () => {
  const thread = await run({ 'main.py': 'import threading\nthreading.Thread(target=print).start()\n' });
  assert.equal(thread.result.error.reason, 'threads');
  assert.match(thread.stderr, /RuntimeError: can't start new thread\nThis program starts a thread\. Threads do not work in the browser playground\. Run the lesson on your computer\.\n$/);
  const process = await run({ 'main.py': 'import subprocess\nsubprocess.run(["ls"])\n' });
  assert.equal(process.result.error.reason, 'process');
  const system = await run({ 'main.py': 'import os, sys\nprint(os.system("echo hi"))\nsys.exit(2)\n' });
  assert.equal(system.stdout, '-1\n');
  assert.deepEqual(system.result.blocked, ['process']);
  assert.match(system.stderr, /Processes do not work in the browser playground/);
});

test('asyncio.run works when the engine can switch stacks', { skip: !jspiSupported }, async () => {
  const { result, stdout } = await run({ 'main.py': 'import asyncio\nasync def answer():\n    await asyncio.sleep(0.01)\n    return 42\nprint(asyncio.run(answer()))\n' });
  assert.equal(result.status, 'ok');
  assert.equal(stdout, '42\n');
});

test('shown, open and saved matplotlib figures come back as PNG images in order', async () => {
  const code = 'import matplotlib.pyplot as plt\nplt.plot([1, 2, 3])\nprint("before show")\nplt.show()\nprint("after show")\nplt.figure()\nplt.plot([3, 2, 1])\nplt.savefig("../outputs/saved.png")\n';
  const { result, stdout, stderr, figures } = await run({ 'main.py': code });
  assert.equal(result.status, 'ok');
  assert.equal(stdout, 'before show\nafter show\n');
  assert.equal(stderr, '');
  assert.deepEqual(figures.map(figure => figure.name), ['Figure 1', '../outputs/saved.png']);
  for (const figure of figures) {
    assert.equal(figure.mime, 'image/png');
    assert.ok(figure.dataUrl.startsWith('data:image/png;base64,iVBOR'));
  }
  const again = await run({ 'main.py': 'import matplotlib\nmatplotlib.use("Agg")\nimport matplotlib.pyplot as plt\nplt.plot([1])\nplt.savefig("plot.png")\nplt.close()\n' });
  assert.deepEqual(again.figures.map(figure => figure.name), ['plot.png']);
});
