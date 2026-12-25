'use strict';

const path = require('path');
const { figure } = require('../../../_shared/figkit.js');
const { load } = require('../../../_shared/chart.js');

const data = load(path.join(__dirname, '../../capture/lab/summary/demos-x86.json')).stateful_agent;
const turns = fidelity => data[fidelity].turns.filter(turn => turn.phase !== 'note');
const memory = turns('memory');
const volumes = turns('volumes');
const phase = { new: 'first call', warm: 'warm', resumed: 'after suspend' };

module.exports = figure('fig-9-5', {
  height: 380,
  title: 'Chat turns under memory and volumes fidelity',
  desc: 'The same eight calls to each actor, with a one second deadline. Memory meets the deadline eight times. Volumes misses it at the first call and after each of three suspends. Both meet it on all four warm calls.',
}, f => {
  f.kicker(16, 24, 'call');
  f.kicker(201, 24, 'memory');
  f.kicker(423, 24, 'volumes');
  memory.forEach((call, index) => {
    const y = 40 + 42 * index;
    f.text(16, y + 21, String(index + 1), { size: 12, hue: 'ink-soft' });
    f.text(46, y + 21, phase[call.phase], { size: 12, weight: 700 });
    for (const [x, turn] of [[201, call], [423, volumes[index]]]) {
      const late = turn.seconds > 1;
      const hue = late ? 'rose' : 'green';
      f.rect(x, y, 201, 32, { hue });
      f.text(x + 14, y + 21, turn.seconds.toFixed(3) + ' s', { size: 12, weight: 700 });
      f.text(x + 187, y + 21, late ? 'late' : 'on time', { anchor: 'end', size: 12, hue });
    }
  });
});
