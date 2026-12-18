'use strict';

const fs = require('fs');
const path = require('path');
const { figure } = require('../../../_shared/figkit.js');

function records(file) {
  const source = path.join(__dirname, '../../capture/lab/C-resume-vs-size', file);
  return fs.readFileSync(source, 'utf8').trim().split('\n').map(line => JSON.parse(line));
}

const events = records('lifecycle-o500.log');
const end = events.filter(row => row.message === 'Actor restored').at(-1);
const start = events.find(row => row.message === 'Actor restoring' && row.span_id === end.span_id);
const node = records('33-atelet-upload-detach.log').find(row =>
  row.trace_id === end.trace_id && row.msg === 'Restore timing breakdown');
const seconds = phase => node['ate.actor.restore.duration.' + phase].toFixed(3) + ' s';
const interval = ((Date.parse(end.time) - Date.parse(start.time)) / 1000).toFixed(3) + ' s';

module.exports = figure('fig-8-7', {
  height: 264,
  title: 'Two spans of a restore for lab-c/o500',
  desc: `For trace ${node.trace_id}, atelet recorded ${seconds('total')} in total, including ${seconds('download')} for download. The worker saw ${interval} inside the ${seconds('worker_restore')} call from atelet.`,
}, f => {
  f.kicker(16, 21, 'trace_id');
  f.text(100, 21, node.trace_id, { size: 12, weight: 700 });
  f.kicker(16, 54, 'atelet');
  f.text(100, 54, 'span ' + node.span_id, { size: 11.5 });
  f.text(624, 54, 'total   ' + seconds('total'), { anchor: 'end', size: 13, weight: 700, hue: 'violet' });
  f.box({ x: 16, y: 69, w: 286, h: 62, hue: 'teal', title: 'download   ' + seconds('download'),
    sub: 'fetch the memory snapshot' });
  const call = f.box({ x: 338, y: 69, w: 286, h: 62, hue: 'violet', title: 'worker_restore   ' + seconds('worker_restore'),
    sub: 'wait for the worker to return' });
  f.kicker(16, 191, 'worker');
  f.text(16, 214, 'span ' + end.span_id, { size: 11.5 });
  f.text(16, 237, 'lab-c/o500', { size: 11.5, hue: 'green' });
  const worker = f.box({ x: 338, y: 177, w: 286, h: 70, hue: 'green', title: 'inside the worker   ' + interval,
    sub: ['Actor restoring    ' + start.time.slice(11, 23), 'Actor restored     ' + end.time.slice(11, 23)] });
  f.arrow(call.bottom(), worker.top(), { style: 'call' });
  f.text(469, 158, 'same trace', { size: 11, anchor: 'end' });
});
