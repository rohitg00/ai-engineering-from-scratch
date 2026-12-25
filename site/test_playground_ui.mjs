import assert from 'node:assert/strict';
import test from 'node:test';

import { BOLD, DIM, STDERR, createAnsiLog, lineRuns, lineText, styleColor } from './playground/src/ui/ansi.js';
import { createDraftStore, createPreferences, fingerprint } from './playground/src/ui/drafts.js';
import { createFigureNames, figuresText, fitSize, isImageUrl, pngSize, sizeText } from './playground/src/ui/figures.js';
import { fileCommand, languageName, localReason } from './playground/src/ui/reasons.js';
import { MAX_SHARE_LENGTH, MAX_SHARE_TEXT, decodeShare, encodeShare } from './playground/src/ui/share.js';
import { createSignals, parsePairs } from './playground/src/ui/signals.js';
import { findLinks, resolveFile } from './playground/src/ui/traceback.js';

function texts(log) {
  return log.lines.map(lineText);
}

function memoryStorage(limit = Infinity) {
  const data = new Map();
  return {
    data,
    getItem: key => (data.has(key) ? data.get(key) : null),
    setItem(key, value) {
      if (value.length > limit) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
    removeItem: key => data.delete(key),
  };
}

test('ansi: newline ends a line and the tail stays open', () => {
  const log = createAnsiLog();
  log.write('stdout', 'one\ntwo\nthr');
  assert.deepEqual(texts(log), ['one', 'two']);
  assert.equal(lineText(log.current), 'thr');
  log.write('stdout', 'ee\n');
  assert.deepEqual(texts(log), ['one', 'two', 'three']);
  assert.equal(log.current, null);
});

test('ansi: carriage return overwrites the current line from column 0', () => {
  const log = createAnsiLog();
  log.write('stdout', 'progress 10%\rprogress 55%');
  assert.equal(lineText(log.current), 'progress 55%');
  log.write('stdout', '\rdone');
  assert.equal(lineText(log.current), 'doneress 55%');
  log.write('stdout', '\n');
  assert.deepEqual(texts(log), ['doneress 55%']);
});

test('ansi: CRLF keeps the line text', () => {
  const log = createAnsiLog();
  log.write('stdout', 'alpha\r\nbeta\r\n');
  assert.deepEqual(texts(log), ['alpha', 'beta']);
});

test('ansi: erase in line clears what a shorter rewrite leaves behind', () => {
  const log = createAnsiLog();
  log.write('stdout', 'step 100 of 100\r\x1b[Kok\n');
  assert.deepEqual(texts(log), ['ok']);
  log.write('stdout', 'abcdef\r\x1b[2Kxy\n');
  assert.deepEqual(texts(log), ['ok', 'xy']);
});

test('ansi: backspace moves the cursor left', () => {
  const log = createAnsiLog();
  log.write('stdout', 'abc\b\bXY\n');
  assert.deepEqual(texts(log), ['aXY']);
});

test('ansi: SGR sets the 16 colors, bold, dim and reset', () => {
  const log = createAnsiLog();
  log.write('stdout', 'a\x1b[31mred\x1b[1mbold\x1b[0mplain\x1b[92;2mbright\x1b[22;39mend\n');
  const runs = log.lines[0].runs;
  assert.deepEqual(runs.map(run => run[0]), ['a', 'red', 'bold', 'plain', 'bright', 'end']);
  assert.equal(runs[0][1], 0);
  assert.equal(styleColor(runs[1][1]), 2);
  assert.equal(runs[2][1] & BOLD, BOLD);
  assert.equal(styleColor(runs[2][1]), 2);
  assert.equal(runs[3][1], 0);
  assert.equal(styleColor(runs[4][1]), 11);
  assert.equal(runs[4][1] & DIM, DIM);
  assert.equal(runs[5][1], 0);
});

test('ansi: unsupported sequences are dropped, not printed', () => {
  const log = createAnsiLog();
  log.write('stdout', '\x1b[?25l\x1b[2Jtext\x1b[38;5;202mx\x1b[48;2;1;2;3my\x1b]0;title\x07z\x1b[4mu\n');
  assert.deepEqual(texts(log), ['textxyzu']);
  assert.equal(log.lines[0].runs.length, 1);
});

test('ansi: an escape split across two chunks is parsed once', () => {
  const log = createAnsiLog();
  log.write('stdout', 'a\x1b[3');
  assert.equal(lineText(log.current), 'a');
  log.write('stdout', '4mb\n');
  assert.deepEqual(texts(log), ['ab']);
  assert.equal(styleColor(log.lines[0].runs[1][1]), 5);
});

test('ansi: stderr text carries the stderr flag and keeps the color', () => {
  const log = createAnsiLog();
  log.write('stdout', 'out ');
  log.write('stderr', '\x1b[33mwarn\x1b[0m\n');
  const runs = log.lines[0].runs;
  assert.equal(runs[0][1] & STDERR, 0);
  assert.equal(runs[1][1] & STDERR, STDERR);
  assert.equal(styleColor(runs[1][1]), 4);
});

test('ansi: styles survive an overwrite', () => {
  const log = createAnsiLog();
  log.write('stdout', 'aaaa\r\x1b[32mbb\x1b[0m');
  const runs = lineRuns(log.current);
  assert.deepEqual(runs.map(run => run[0]), ['bb', 'aa']);
  assert.equal(styleColor(runs[0][1]), 3);
  assert.equal(runs[1][1], 0);
});

test('ansi: a very long line wraps softly and copies without a break', () => {
  const log = createAnsiLog();
  const long = 'x'.repeat(9000);
  log.write('stdout', long + '\nnext\n');
  assert.equal(log.lines.length, 4);
  assert.equal(log.lines[0].soft, true);
  assert.equal(log.lines[2].soft, false);
  assert.equal(log.text(), long + '\nnext\n');
});

test('ansi: clear empties the log and resets the style', () => {
  const log = createAnsiLog();
  log.write('stdout', '\x1b[31mred\nmore');
  log.clear();
  assert.equal(log.lines.length, 0);
  assert.equal(log.current, null);
  log.write('stdout', 'plain\n');
  assert.equal(log.lines[0].runs[0][1], 0);
});

test('ansi: 2 MB in 8 KB chunks parses in well under a second', () => {
  const log = createAnsiLog();
  const row = 'epoch 12 loss 0.4312 acc 0.8891 lr 0.00100\n';
  const chunk = row.repeat(Math.ceil(8192 / row.length));
  const started = performance.now();
  let written = 0;
  while (written < 2_000_000) {
    log.write('stdout', chunk);
    written += chunk.length;
  }
  const elapsed = performance.now() - started;
  assert.ok(log.lines.length > 40_000);
  assert.ok(elapsed < 1000, 'took ' + elapsed + ' ms');
});

test('traceback: frame lines link to lesson files only', () => {
  const files = ['main.py', 'utils.py', 'main.ts'];
  const text = '  File "main.py", line 42, in train';
  assert.deepEqual(findLinks(text, files), [{ start: 2, end: 25, file: 'main.py', line: 42 }]);
  assert.equal(text.slice(2, 25), 'File "main.py", line 42');
  assert.deepEqual(findLinks('  File "/lib/python312.zip/runpy.py", line 88, in run_path', files), []);
  assert.deepEqual(findLinks('  File "<string>", line 1', files), []);
});

test('traceback: absolute sandbox paths resolve to the lesson file', () => {
  const files = ['main.py'];
  const links = findLinks('  File "/repo/phases/01-math/08-optimization/code/main.py", line 7, in <module>', files);
  assert.equal(links.length, 1);
  assert.equal(links[0].file, 'main.py');
  assert.equal(links[0].line, 7);
});

test('traceback: warning locations link too and do not overlap frames', () => {
  const files = ['main.py', 'optimizers.py'];
  const links = findLinks('main.py:12: RuntimeWarning: divide by zero', files);
  assert.deepEqual(links, [{ start: 0, end: 10, file: 'main.py', line: 12 }]);
  const both = findLinks('File "main.py", line 3 (optimizers.py:9)', files);
  assert.deepEqual(both.map(link => link.file + ':' + link.line), ['main.py:3', 'optimizers.py:9']);
  assert.deepEqual(findLinks('see other.py:4 and main.pyc:3', files), []);
});

test('traceback: resolveFile rejects unknown files', () => {
  assert.equal(resolveFile('./main.py', ['main.py']), 'main.py');
  assert.equal(resolveFile('tests/test_main.py', ['main.py']), '');
  assert.equal(resolveFile('', ['main.py']), '');
});

test('signals: reads the pair formats the lessons print', () => {
  assert.deepEqual(parsePairs('epoch 3 loss 0.412 acc 0.88').map(pair => [pair.key, pair.value]), [['epoch', 3], ['loss', 0.412], ['acc', 0.88]]);
  assert.deepEqual(parsePairs('step=100 loss=0.5').map(pair => [pair.key, pair.value]), [['step', 100], ['loss', 0.5]]);
  assert.deepEqual(parsePairs('Epoch 1/10 - loss: 0.53').map(pair => [pair.key, pair.value, pair.total]), [['Epoch', 1, 10], ['loss', 0.53, null]]);
  assert.deepEqual(parsePairs('    Epoch 3: loss=0.412, accuracy=88%').map(pair => [pair.key, pair.value, pair.unit]), [['Epoch', 3, ''], ['loss', 0.412, ''], ['accuracy', 88, '%']]);
  assert.deepEqual(parsePairs('step 100: D(real)=0.61  D(fake)=0.38').map(pair => pair.key), ['step', 'D(real)', 'D(fake)']);
  assert.deepEqual(parsePairs('Epoch 2/5 | Avg Loss: 1.25e-3').map(pair => [pair.key, pair.value]), [['Epoch', 2], ['Avg Loss', 0.00125]]);
});

test('signals: ignores numbers that are not metrics', () => {
  assert.deepEqual(parsePairs('Minimizing f(x,y) = (1-x)^2 + 100(y-x^2)^2'), []);
  assert.deepEqual(parsePairs('Time: 12.5s (0.3s/epoch)'), []);
  assert.deepEqual(parsePairs('layer3 conv2d v1.2.3'), []);
});

test('signals: a metric needs three lines before it is offered', () => {
  const signals = createSignals();
  signals.push('epoch 1 loss 0.9');
  signals.push('epoch 2 loss 0.7');
  assert.deepEqual(signals.series(), []);
  signals.push('epoch 3 loss 0.5');
  const [loss] = signals.series();
  assert.equal(loss.key, 'loss');
  assert.equal(loss.stepKey, 'epoch');
  assert.deepEqual(loss.segments[0].points, [{ x: 1, value: 0.9, text: '0.9' }, { x: 2, value: 0.7, text: '0.7' }, { x: 3, value: 0.5, text: '0.5' }]);
});

test('signals: every plotted value is a value the program printed', () => {
  const signals = createSignals();
  const printed = [];
  for (let step = 0; step < 50; step += 1) {
    const loss = Number((1 / (step + 1)).toFixed(4));
    const accuracy = Number((step * 1.7).toFixed(1));
    printed.push(loss, accuracy);
    signals.push(`Step ${step * 10} | Loss: ${loss} | Accuracy: ${accuracy}%`);
  }
  const series = signals.series();
  assert.deepEqual(series.map(item => item.key), ['Loss', 'Accuracy']);
  assert.equal(series[1].unit, '%');
  const drawn = series.flatMap(item => item.segments.flatMap(segment => segment.points.map(point => point.value)));
  assert.equal(drawn.length, 100);
  for (const value of drawn) assert.ok(printed.includes(value));
  assert.deepEqual(series[0].segments[0].points.slice(0, 3).map(point => point.x), [0, 10, 20]);
});

test('signals: an invalid first step does not hide later epoch rows', () => {
  const signals = createSignals();
  signals.push('epoch loss');
  signals.push('-1 0.9');
  signals.push('1 0.8');
  signals.push('2 0.7');
  signals.push('3 0.6');
  const [loss] = signals.series();
  assert.equal(loss.stepKey, 'epoch');
  assert.deepEqual(loss.segments.flatMap(segment => segment.points.map(point => point.x)), [1, 2, 3]);
});

test('signals: output without a step does not use up chart slots', () => {
  const signals = createSignals();
  for (let index = 0; index < 100; index += 1) signals.push(`metric_${index}: ${index}`);
  for (let epoch = 1; epoch <= 3; epoch += 1) signals.push(`epoch ${epoch} loss ${1 / epoch}`);
  const series = signals.series();
  assert.equal(series.length, 1);
  assert.equal(series[0].key, 'loss');
});

test('signals: numbers printed without an epoch or step are not plotted', () => {
  const signals = createSignals();
  signals.push('warming up');
  signals.push('loss: 0.9');
  signals.push('');
  signals.push('loss: 0.8');
  signals.push('loss: 0.7');
  signals.push('K=1 accuracy=0.97');
  signals.push('K=5 accuracy=0.95');
  signals.push('K=9 accuracy=0.93');
  assert.deepEqual(signals.series(), []);
});

test('signals: a step that starts again opens a new segment with the title printed above it', () => {
  const signals = createSignals();
  signals.push('Training with SGD');
  for (let epoch = 1; epoch <= 3; epoch += 1) signals.push(`epoch ${epoch} loss ${1 / epoch}`);
  signals.push('Training with Adam');
  for (let epoch = 1; epoch <= 3; epoch += 1) signals.push(`epoch ${epoch} loss ${0.5 / epoch}`);
  const [loss] = signals.series();
  assert.deepEqual(loss.segments.map(segment => segment.label), ['Training with SGD', 'Training with Adam']);
  assert.deepEqual(loss.segments.map(segment => segment.points.length), [3, 3]);
});

test('signals: a header row and numeric rows make one series per column', () => {
  const signals = createSignals();
  const output = [
    '============================================================',
    '  Gradient Descent',
    '============================================================',
    '    Step           x           y            Loss      Dist',
    '  ----------------------------------------------------',
    '       0   -1.000000    1.000000      4.00000000    2.0000',
    '     500   -0.768425    0.598560      3.13386082    1.8134',
    '    1000   -0.446429    0.206510      2.09735727    1.6498',
    '',
    '============================================================',
    '  SGD + Momentum',
    '============================================================',
    '    Step           x           y            Loss      Dist',
    '  ----------------------------------------------------',
    '       0   -1.000000    1.000000      4.00000000    2.0000',
    '     500   -0.463331    0.221876      2.14652271    1.6574',
    '    1000    0.359922    0.126455      0.41065399    1.0830',
    '',
    '  Target: x=1.000000, y=1.000000, loss=0.00000000',
  ];
  for (const line of output) signals.push(line);
  const series = signals.series();
  assert.deepEqual(series.map(item => item.key), ['x', 'y', 'Loss', 'Dist']);
  const loss = series[2];
  assert.equal(loss.stepKey, 'Step');
  assert.deepEqual(loss.segments.map(segment => segment.label), ['Gradient Descent', 'SGD + Momentum']);
  assert.deepEqual(loss.segments[1].points, [{ x: 0, value: 4, text: '4.00000000' }, { x: 500, value: 2.14652271, text: '2.14652271' }, { x: 1000, value: 0.41065399, text: '0.41065399' }]);
  assert.equal(series[1].count, 6);
});

test('signals: a value that never changes and has no step is not offered', () => {
  const signals = createSignals();
  for (let index = 0; index < 4; index += 1) signals.push('  loss 1e-8 .......... 1e+5');
  assert.deepEqual(signals.series(), []);
});

test('signals: long lines are skipped and reset clears the series', () => {
  const signals = createSignals({ maxLineLength: 40 });
  for (let epoch = 1; epoch <= 3; epoch += 1) signals.push(`epoch ${epoch} loss 0.${epoch} ${'pad '.repeat(20)}`);
  assert.deepEqual(signals.series(), []);
  for (let epoch = 1; epoch <= 3; epoch += 1) signals.push(`epoch ${epoch} loss 0.${epoch}`);
  assert.equal(signals.series().length, 1);
  signals.reset();
  assert.deepEqual(signals.series(), []);
});

test('drafts: an edit is saved per lesson and file and read back', () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage, 'phases/01/08', () => 1234);
  assert.equal(store.load('main.py', 'print(1)\n'), null);
  assert.equal(store.save('main.py', 'print(2)\n', 'print(1)\n'), true);
  assert.deepEqual(store.load('main.py', 'print(1)\n'), { text: 'print(2)\n', savedAt: 1234, upstreamChanged: false });
  assert.equal(store.load('utils.py', 'print(1)\n'), null);
  assert.equal(createDraftStore(storage, 'phases/01/09').load('main.py', 'print(1)\n'), null);
});

test('drafts: text equal to the lesson code removes the draft', () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage, 'lesson');
  store.save('main.py', 'changed', 'lesson code');
  assert.equal(storage.data.size, 1);
  store.save('main.py', 'lesson code', 'lesson code');
  assert.equal(storage.data.size, 0);
  store.save('main.py', 'changed', 'lesson code');
  assert.equal(store.load('main.py', 'changed'), null);
  assert.equal(storage.data.size, 0);
});

test('drafts: a change in the lesson code after the save is reported', () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage, 'lesson');
  store.save('main.py', 'my edit', 'lesson v1');
  assert.equal(store.load('main.py', 'lesson v1').upstreamChanged, false);
  assert.equal(store.load('main.py', 'lesson v2').upstreamChanged, true);
  store.save('main.py', 'my edit', 'lesson v2');
  assert.equal(store.load('main.py', 'lesson v2').upstreamChanged, false);
});

test('drafts: remove deletes one file only', () => {
  const storage = memoryStorage();
  const store = createDraftStore(storage, 'lesson');
  store.save('a.py', 'a2', 'a');
  store.save('b.py', 'b2', 'b');
  store.remove('a.py');
  assert.equal(store.load('a.py', 'a'), null);
  assert.equal(store.load('b.py', 'b').text, 'b2');
});

test('drafts: a full or blocked storage reports false and does not throw', () => {
  const store = createDraftStore(memoryStorage(20), 'lesson');
  assert.equal(store.save('main.py', 'x'.repeat(100), 'lesson code'), false);
  const none = createDraftStore(null, 'lesson');
  assert.equal(none.available, false);
  assert.equal(none.save('main.py', 'x', 'y'), false);
  assert.equal(none.load('main.py', 'y'), null);
  const broken = createDraftStore({ getItem: () => '{not json', setItem() {}, removeItem() {} }, 'lesson');
  assert.equal(broken.load('main.py', 'y'), null);
});

test('reasons: every local reason has plain sentences and names the packages', () => {
  const reasons = ['packages', 'no-python', 'no-entry', 'threads', 'process', 'network', 'async', 'jspi', 'input', 'files', 'timeout', 'error', 'unverified'];
  const seen = new Set();
  for (const reason of reasons) {
    const text = localReason({ reason, needs: [] });
    assert.match(text, /^This lesson .+\.$/);
    assert.doesNotMatch(text, /[—–!]/);
    seen.add(text);
  }
  assert.equal(seen.size, reasons.length);
  assert.equal(localReason({ reason: 'packages', needs: ['torch'] }), 'This lesson needs torch. Python in the browser does not have this package.');
  assert.equal(localReason({ reason: 'packages', needs: ['torch', 'torchvision', 'h5py'] }), 'This lesson needs torch, torchvision and h5py. Python in the browser does not have these packages.');
  assert.equal(localReason({ reason: 'something-new' }), localReason({ reason: 'unverified' }));
});

test('reasons: each language gets its own local command', () => {
  const lesson = { path: 'phases/01-math/08-optimization' };
  assert.equal(fileCommand(lesson, { name: 'main.jl', language: 'julia' }), 'julia phases/01-math/08-optimization/code/main.jl');
  assert.equal(fileCommand(lesson, { name: 'main.ts', language: 'typescript' }), 'npx tsx phases/01-math/08-optimization/code/main.ts');
  assert.match(fileCommand(lesson, { name: 'main.rs', language: 'rust' }), /^rustc --edition 2021 phases\/01-math\/08-optimization\/code\/main\.rs /);
  assert.equal(fileCommand(lesson, { name: 'notes.txt', language: 'text' }), '');
  assert.equal(languageName('cpp'), 'C++');
});

test('signals: each point keeps the text the program printed', () => {
  const signals = createSignals();
  for (const line of ['step 1: loss 4.00000000 acc 12.50%', 'step 2: loss 1.61e-6 acc 50%', 'step 3: loss -0.50 acc 100.0%']) signals.push(line);
  const [loss, acc] = signals.series();
  assert.deepEqual(loss.segments[0].points.map(point => point.text), ['4.00000000', '1.61e-6', '-0.50']);
  assert.deepEqual(loss.segments[0].points.map(point => point.value), [4, 0.00000161, -0.5]);
  assert.deepEqual(acc.segments[0].points.map(point => point.text), ['12.50', '50', '100.0']);
  assert.equal(acc.unit, '%');
});

test('drafts: fingerprint separates texts and preferences round-trip', () => {
  assert.equal(fingerprint('abc'), fingerprint('abc'));
  assert.notEqual(fingerprint('abc'), fingerprint('abd'));
  assert.notEqual(fingerprint('ab'), fingerprint('abc'));
  const preferences = createPreferences(memoryStorage());
  assert.equal(preferences.get('split', 0.5), 0.5);
  preferences.set('split', 0.62);
  assert.equal(preferences.get('split', 0.5), 0.62);
  assert.equal(createPreferences(null).get('wrap', false), false);
});

function pngUrl(width, height) {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(bytes);
  bytes.write('IHDR', 12, 'latin1');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return 'data:image/png;base64,' + bytes.toString('base64');
}

test('ansi: seal ends an open line so a figure can follow, and the copied text has no break', () => {
  const log = createAnsiLog();
  log.write('stdout', 'before\nbetween');
  log.seal();
  assert.deepEqual(texts(log), ['before', 'between']);
  assert.equal(log.current, null);
  log.write('stdout', ' and after\n');
  assert.deepEqual(texts(log), ['before', 'between', ' and after']);
  assert.equal(log.text(), 'before\nbetween and after\n');
});

test('ansi: seal with no open line changes nothing', () => {
  const log = createAnsiLog();
  log.seal();
  log.write('stdout', 'one\n');
  const revision = log.revision;
  log.seal();
  assert.deepEqual(texts(log), ['one']);
  assert.equal(log.revision, revision);
  assert.equal(log.text(), 'one\n');
});

test('figures: only image data URLs of the four known types are shown', () => {
  for (const type of ['png', 'jpeg', 'gif', 'svg+xml']) assert.equal(isImageUrl('data:image/' + type + ';base64,AAAA'), true, type);
  for (const value of ['', null, undefined, 42, 'https://example.com/a.png', 'javascript:alert(1)', 'data:text/html;base64,AAAA', 'data:image/png,AAAA', 'blob:x']) assert.equal(isImageUrl(value), false, String(value));
});

test('figures: a PNG gives its pixel size before the browser decodes it', () => {
  assert.deepEqual(pngSize(pngUrl(1200, 400)), { width: 1200, height: 400 });
  assert.deepEqual(pngSize(pngUrl(2700, 2400)), { width: 2700, height: 2400 });
  assert.equal(sizeText(pngSize(pngUrl(640, 480))), '640 × 480 px');
  assert.equal(sizeText(null), '');
  for (const value of [pngUrl(0, 10), 'data:image/png;base64,AAAA', 'data:image/png;base64,%%%', 'data:image/jpeg;base64,' + pngUrl(4, 4).slice(22), '', null]) assert.equal(pngSize(value), null, String(value));
});

test('figures: a tall figure is scaled to the height limit, keeps its ratio and a small one keeps its size', () => {
  assert.deepEqual(fitSize({ width: 2700, height: 2400 }, 420), { width: 472, height: 420 });
  assert.deepEqual(fitSize({ width: 1200, height: 400 }, 420), { width: 1200, height: 400 });
  assert.deepEqual(fitSize({ width: 640, height: 480 }, 420), { width: 560, height: 420 });
  assert.deepEqual(fitSize({ width: 3, height: 9000 }, 420), { width: 1, height: 420 });
  assert.equal(fitSize(null), null);
  assert.equal(fitSize({ width: 0, height: 10 }), null);
});

test('figures: plotted figures are numbered in the order they arrive and a file keeps its name', () => {
  const names = createFigureNames();
  assert.deepEqual(['Figure 1', 'Figure 1', 'notebook_plot.png', 'Figure 7', '', undefined, ' ../outputs/loss.svg '].map(name => names.next(name)),
    ['Figure 1', 'Figure 2', 'notebook_plot.png', 'Figure 3', 'Figure 4', 'Figure 5', '../outputs/loss.svg']);
  names.reset();
  assert.equal(names.next('Figure 9'), 'Figure 1');
  assert.equal(figuresText(1), '1 figure');
  assert.equal(figuresText(3), '3 figures');
});

test('share: code and file name survive the trip through a link', async () => {
  const text = 'import math\n\nprint("π ≈", round(math.pi, 4))  # naïve\n'.repeat(40);
  const fragment = await encodeShare('code/main.py', text);
  assert.match(fragment, /^pg=1\.[A-Za-z0-9_-]+\.z[A-Za-z0-9_-]+$/);
  assert.ok(fragment.length < text.length, 'repeated code is compressed');
  assert.deepEqual(await decodeShare('#' + fragment), { name: 'code/main.py', text });
  assert.deepEqual(await decodeShare(fragment), { name: 'code/main.py', text });
});

test('share: short code that does not shrink is stored as plain text', async () => {
  const fragment = await encodeShare('main.py', 'x=1');
  assert.match(fragment, /^pg=1\.[A-Za-z0-9_-]+\.u[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeShare(fragment), { name: 'main.py', text: 'x=1' });
});

test('share: a link that is damaged, foreign or too long gives nothing', async () => {
  const fragment = await encodeShare('main.py', 'print(1)\n'.repeat(30));
  for (const bad of ['', '#', '#top', 'pg=2.' + fragment.slice(5), fragment.slice(0, -6) + '!!!!!!', fragment.replace('.z', '.q'), fragment + '.x', 'pg=1.bWFpbi5weQ.z' + 'A'.repeat(40), 'pg=1.bWFpbi5weQ.u' + 'A'.repeat(MAX_SHARE_LENGTH)]) {
    assert.equal(await decodeShare(bad), null, bad.slice(0, 40));
  }
});

test('share: code that does not fit in a link is refused, not cut', async () => {
  let noise = '';
  let seed = 7;
  while (noise.length < MAX_SHARE_LENGTH * 2) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    noise += seed.toString(36);
  }
  assert.equal(await encodeShare('main.py', noise), null);
  assert.equal(await encodeShare('main.py', 'a'.repeat(MAX_SHARE_TEXT + 1)), null);
});

test('share: a small link cannot unpack into a huge file', async () => {
  const packed = new Uint8Array(await new Response(new Blob(['a'.repeat(MAX_SHARE_TEXT * 8)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const body = Buffer.from(packed).toString('base64url');
  assert.ok(body.length < MAX_SHARE_LENGTH);
  assert.equal(await decodeShare('pg=1.bWFpbi5weQ.z' + body), null);
});
