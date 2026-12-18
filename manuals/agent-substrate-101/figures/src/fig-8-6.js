'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const run = load(path.join(__dirname, '../../capture/lab/summary/parking-x86.json'));
function resultOf(event) {
  const [status, seconds] = run.parking_trace.find(row => row.event === event).fields;
  return `HTTP ${status} in ${Number(seconds).toFixed(2)} s`;
}
const failed = resultOf('p3-no-free-worker');
const served = resultOf('p3-served-after-park');

module.exports = figure('fig-8-6', {
  height: 240,
  title: 'Two requests for p3 in the parking pool',
  desc: `Each worker holds one actor and has booked all 1000 millicores. The first request for p3 gets ${failed}. A suspend of p1 releases one CPU and the second request gets ${served}.`,
}, f => {
  f.kicker(16, 22, 'parking pool');
  f.kicker(227, 22, 'during the wait');
  f.kicker(438, 22, 'request for p3');
  for (const [index, result] of [failed, served].entries()) {
    const y = 36 + index * 104;
    const pool = f.box({ x: 16, y, w: 184, h: 80, hue: 'violet', title: '2 workers',
      sub: ['p1 books 1000 / 1000 m', 'p2 books 1000 / 1000 m'] });
    const change = f.box({ x: 227, y, w: 184, h: 80, hue: index ? 'amber' : 'indigo',
      title: index ? 'SuspendActor' : 'atenet-router',
      sub: index ? ['p1 suspends', '1000 m free on one worker'] : ['p1 and p2 stay active', '0 m free on either worker'] });
    const outcome = f.box({ x: 438, y, w: 186, h: 80, hue: index ? 'green' : 'rose', title: result,
      sub: index ? ['p3 takes the place of p1', 'p2 keeps running'] : ['parking budget spent', 'p3 stays suspended'] });
    f.arrow(pool.right(), change.left(), { style: index ? 'state' : 'call' });
    f.arrow(change.right(), outcome.left(), { style: index ? 'call' : 'fail' });
  }
});
