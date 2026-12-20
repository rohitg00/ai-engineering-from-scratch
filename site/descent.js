(function () {
  'use strict';

  const minimum = { x: 0.55, y: 0.27 };
  const steps = 10;
  const stepDuration = 720;

  function loss(x, y) {
    const radius = (x - minimum.x) ** 2 + (y - minimum.y) ** 2;
    const left = Math.exp(-((x + 1.26) ** 2 + 1.31 * (y - 0.5) ** 2) / 1.65);
    const right = Math.exp(-0.94 * ((x - 1.24) ** 2 + (y + 0.82) ** 2));
    const front = Math.exp(-2 * ((x - 1.46) ** 2 + (y - 1.52) ** 2));
    return radius * (0.071 + 0.49 * left + 0.71 * right + 0.54 * front);
  }

  function descent(rate) {
    const path = [];
    const h = 0.0001;
    let x = -1.9;
    let y = 0.54;
    for (let i = 0; i <= steps; i++) {
      path.push({ x, y, loss: loss(x, y) });
      if (i === steps) break;
      const dx = (loss(x + h, y) - loss(x - h, y)) / (2 * h);
      const dy = (loss(x, y + h) - loss(x, y - h)) / (2 * h);
      x -= rate * dx;
      y -= rate * dy;
    }
    return path;
  }

  function project({ x, y }) {
    return [310 + 75 * x - 49 * y, 236 + 18 * x + 32 * y - 65 * loss(x, y)];
  }

  function coordinates(point) {
    return project(point).map(value => value.toFixed(1)).join(',');
  }

  function surface() {
    const columns = 66;
    const rows = 52;
    let strips = '';
    let previous;
    for (let j = 0; j <= rows; j++) {
      const y = 3.9 * (j / rows - 0.5);
      const row = Array.from({ length: columns + 1 }, (_, i) =>
        coordinates({ x: 4.8 * (i / columns - 0.5), y }));
      if (previous) {
        const fill = 'M' + previous.join('L') + 'L' + row.slice().reverse().join('L') + 'Z';
        const grid = row.map((point, i) => 'M' + previous[i] + 'L' + point).join('');
        strips += '<path d="' + fill + '"/><path fill="none" stroke="currentColor" d="M' + row.join('L') + grid + '"/>';
      }
      previous = row;
    }
    return strips;
  }

  function trajectory(path) {
    const route = ['M' + coordinates(path[0])];
    for (let i = 1; i < path.length; i++) {
      const start = path[i - 1];
      const end = path[i];
      for (let n = 1; n <= 16; n++) {
        route.push('L' + coordinates(interpolate(start, end, n / 16)));
      }
    }
    return route.join('');
  }

  function interpolate(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { loss, minimum, descent, project, steps };
    return;
  }

  const figure = document.querySelector('[data-descent]');
  if (!figure) return;
  const select = selector => figure.querySelector(selector);
  const slider = select('input');
  const rate = select('select');
  const play = select('[data-play]');
  const marker = select('[data-marker]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let path;
  let frame;
  let discrete;
  let step = 0;

  select('[data-mesh]').innerHTML = surface();
  slider.max = steps;

  function position(point) {
    const [x, y] = project(point);
    marker.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
  }

  function show(index) {
    step = index;
    const point = path[step];
    const value = point.loss.toFixed(3);
    position(point);
    slider.value = step;
    slider.style.setProperty('--position', step * 100 / steps + '%');
    const numbers = [step, steps, value];
    const description = 'Step {n1} of {n2}, loss {n3}'.replace(/\{n(\d+)\}/g, (_, n) => numbers[n - 1]);
    slider.setAttribute('aria-valuetext', description);
    select('[data-loss]').textContent = value;
    select('[data-index]').textContent = step;
    const label = step === steps ? 'Replay descent' : 'Play descent';
    play.setAttribute('aria-label', frame ? 'Pause descent' : label);
  }

  function pause() {
    if (!frame) return;
    if (discrete) clearTimeout(frame);
    else cancelAnimationFrame(frame);
    frame = null;
    play.dataset.play = '';
    show(step);
  }

  function start() {
    if (step === steps) show(0);
    const initial = step;
    const started = performance.now();
    const tick = now => {
      const progress = initial + Math.max(0, now - started) / stepDuration;
      const index = Math.min(steps, Math.floor(progress));
      if (index !== step) show(index);
      if (step === steps) return pause();
      const t = progress - step;
      position(interpolate(path[step], path[step + 1], t * t * (3 - 2 * t)));
      frame = requestAnimationFrame(tick);
    };
    play.dataset.play = 'playing';
    play.setAttribute('aria-label', 'Pause descent');
    discrete = reduced.matches;
    if (discrete) {
      frame = setTimeout(function advance() {
        show(step + 1);
        if (step === steps) return pause();
        frame = setTimeout(advance, stepDuration);
      }, stepDuration);
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  function plot() {
    path = descent(Number(rate.value));
    select('[data-explain]').textContent = rate.selectedOptions[0].dataset.hint;
    select('[data-trajectory]').setAttribute('d', trajectory(path));
    select('[data-dots]').innerHTML = path.map(point =>
      '<circle transform="translate(' + coordinates(point) + ')" r="4.3"/>').join('');
    show(Number(slider.value));
  }

  play.addEventListener('click', () => frame ? pause() : start());
  slider.addEventListener('input', () => {
    const index = Number(slider.value);
    pause();
    show(index);
  });
  rate.addEventListener('change', () => {
    pause();
    plot();
  });
  select('[data-reset]').addEventListener('click', () => {
    pause();
    show(0);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  reduced.addEventListener('change', pause);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting) pause();
    }).observe(figure);
  }
  plot();
  select('.descent-controls').hidden = false;
}());
