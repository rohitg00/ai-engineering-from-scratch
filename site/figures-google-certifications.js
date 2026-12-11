/* figures-google-certifications.js: interactive mechanism labs for the Google
   Cloud certification curriculum. Loads after lesson-figures.js and registers
   through window.LF. Vanilla ES5, no dependencies. */
(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;

  var el = LF.el;
  var svgEl = LF.svgEl;
  var slider = LF.slider;
  var clamp = LF.clamp;
  var INK = 'var(--ink,#1a1a1a)';
  var MUTE = 'var(--ink-mute,#777)';
  var BP = 'var(--blueprint,#3553ff)';
  var BG = 'var(--bg,#fafaf5)';
  var SURF = 'var(--bg-surface,#eee)';
  var RULE = 'var(--rule-soft,#ddd)';
  var WARN = 'var(--warn,#b8870f)';
  var STRONG = { 'text-anchor': 'middle', 'font-weight': 700 };
  var SMALL = { 'font-size': 10 };
  var VALUE = { 'text-anchor': 'end', 'font-weight': 700 };

  function ensureStyles() {
    if (document.getElementById('cert-figure-styles')) return;
    var style = document.createElement('style');
    style.id = 'cert-figure-styles';
    style.textContent = [
      '.cf-status{font-family:var(--font-display,monospace);font-size:clamp(2rem,7vw,3.4rem);line-height:1;color:var(--blueprint,#3553ff)}',
      '.cf-status small{display:block;margin-top:8px;font-family:var(--font-mono,monospace);font-size:.68rem;line-height:1.45;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-soft,#555)}',
      '.cf-lanes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px}',
      '.cf-lane{padding:10px;border:1px solid var(--rule-soft,#ddd);font-family:var(--font-mono,monospace);font-size:.68rem;text-align:center;color:var(--ink-mute,#777)}',
      '.cf-lane.is-active{border-color:var(--blueprint,#3553ff);background:var(--blueprint-tint,rgba(53,83,255,.08));color:var(--blueprint,#3553ff)}',
      '.lesson-figure .lf-out svg.cf-strip{max-width:460px;margin:0 auto 14px}',
      '@media(max-width:640px){.cf .lf-head{flex-direction:column;align-items:flex-start;gap:4px}.cf-lanes{grid-template-columns:1fr}.lesson-figure .lf-out svg.cf-strip{width:calc(100% + 24px);max-width:none;margin:0 -12px 14px}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function shell(host, config, controls, output) {
    ensureStyles();
    host.setAttribute('data-static-time', '3.2');
    host.appendChild(el('div', { class: 'lf cf' }, [
      el('div', { class: 'lf-head' }, [
        el('span', { class: 'lf-label' }, [config.title]),
        el('span', {}, [config.hint])
      ]),
      el('div', { class: 'lf-body' }, [controls, output]),
      el('div', { class: 'lf-cap' }, [config.caption])
    ]));
  }

  function anim(attr, values, dur, extra) {
    var attrs = { attributeName: attr, values: values, dur: dur + 's', repeatCount: 'indefinite' };
    for (var key in extra) attrs[key] = extra[key];
    return svgEl(extra && extra.type ? 'animateTransform' : 'animate', attrs);
  }

  function add(svg, tag, attrs) {
    return svg.appendChild(svgEl(tag, attrs));
  }

  function txt(svg, x, y, s, fill, extra) {
    var attrs = { x: x, y: y, fill: fill || MUTE };
    for (var key in extra) attrs[key] = extra[key];
    return svg.appendChild(svgEl('text', attrs, [document.createTextNode(s)]));
  }

  function packet(svg, d, a, b, dur) {
    var t = '0;' + a + ';' + b + ';1';
    var dot = add(svg, 'circle', { r: 4, fill: BP, stroke: BG, 'stroke-width': 1.5, opacity: '0' });
    dot.appendChild(anim('opacity', '0;1;0;0', dur, { calcMode: 'discrete', keyTimes: t }));
    dot.appendChild(svgEl('animateMotion', { path: d, dur: dur + 's', repeatCount: 'indefinite', calcMode: 'linear', keyPoints: '0;0;1;1', keyTimes: t }));
  }

  function link(svg, d, a, b) {
    add(svg, 'path', { d: d, fill: 'none', stroke: RULE, 'stroke-width': 1.4 });
    packet(svg, d, a, b, 4);
  }

  function flowIn(svg, values, cy) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    values.forEach(function (value, i) {
      var y = cy + (i - (values.length - 1) / 2) * 24;
      add(svg, 'rect', { x: 2, y: y - 10, width: 70, height: 20, rx: 10, fill: SURF, stroke: RULE });
      txt(svg, 37, y + 4, String(value), INK, STRONG);
      link(svg, 'M72 ' + y + 'C96 ' + y + ' 94 ' + cy + ' 118 ' + cy, (0.06 + i * 0.06).toFixed(2), (0.26 + i * 0.06).toFixed(2));
    });
    add(svg, 'circle', { cx: 132, cy: cy, r: 14, fill: BG, stroke: BP, 'stroke-width': 1.6 });
    txt(svg, 132, cy + 4, 'f', BP, STRONG);
  }

  function fill(svg, y, w, h, color, a) {
    add(svg, 'path', { d: 'M160 ' + (y + h / 2) + 'h' + w, stroke: color, 'stroke-width': h, 'stroke-dasharray': w + ' 999' })
      .appendChild(anim('stroke-dashoffset', w + ';' + w + ';0;0;' + w, 4, {
        calcMode: 'spline', keyTimes: '0;' + a + ';' + (a + 0.2).toFixed(2) + ';0.94;1',
        keySplines: '0 0 1 1;0.23 1 0.32 1;0 0 1 1;0.4 0 1 1'
      }));
  }

  function gauge(svg, name, percent, color, marks, zones) {
    var value = clamp(Math.round(percent), 0, 100);
    link(svg, 'M146 36H160', 0.34, 0.4);
    txt(svg, 160, 20, name, MUTE, SMALL);
    txt(svg, 318, 40, value + '%', color, VALUE);
    add(svg, 'rect', { x: 160, y: 28, width: 126, height: 16, fill: RULE, 'fill-opacity': 0.6 });
    (zones || []).forEach(function (zone) {
      add(svg, 'rect', { x: 160 + zone[0] * 1.26, y: 28, width: (zone[1] - zone[0]) * 1.26, height: 16, fill: zone[2], 'fill-opacity': 0.3 });
    });
    fill(svg, 32, value * 1.26, 8, color, 0.42);
    marks.forEach(function (mark) {
      add(svg, 'path', { d: 'M' + (160 + mark * 1.26) + ' 24V48', stroke: INK });
      txt(svg, 160 + mark * 1.26, 62, String(mark), MUTE, { 'text-anchor': 'middle' });
    });
  }

  function lab(host, config, state, controls, parts, render, height) {
    var svg = svgEl('svg', { class: 'cf-strip', viewBox: '0 0 320 ' + height, 'font-family': 'var(--font-mono,monospace)', 'font-size': 11 });
    var status = el('div', { class: 'cf-status', 'aria-live': 'polite' });
    var out = {
      meta: el('div', { class: 'lf-meta' }),
      formula: el('div', { class: 'lf-formula' }),
      say: function (main, detail) { status.innerHTML = main + '<small>' + detail + '</small>'; }
    };
    state._render = function () { render(svg, out); };
    shell(host, config,
      el('div', { class: controls.length > 1 ? 'lf-grid' : '' }, controls.map(function (c) { return slider(state, c[0], c[1], c[2], c[3], c[4]); })),
      el('div', { class: 'lf-out' }, [svg, status].concat(parts, [out.meta, out.formula])));
    state._render();
  }

  function makeDecision(config) {
    return function (host) {
      var state = { a: config.a.defaultValue, b: config.b.defaultValue };
      lab(host, config, state, [['a', config.a.label, 0, 100, 1], ['b', config.b.label, 0, 100, 1]], [], function (svg, out) {
        var scores = config.choices.map(function (choice) {
          return clamp(choice.base + choice.a * ((state.a - 50) / 50) + choice.b * ((state.b - 50) / 50), 0, 100);
        });
        var best = scores.indexOf(Math.max.apply(null, scores));
        flowIn(svg, [state.a, state.b], 42);
        link(svg, 'M146 42C154 42 152 ' + (21 + best * 26) + ' 160 ' + (21 + best * 26), 0.34, 0.42);
        config.choices.forEach(function (choice, i) {
          var value = Math.round(scores[i]);
          var color = i === best ? BP : MUTE;
          txt(svg, 160, 13 + i * 26, choice.name, MUTE, SMALL);
          txt(svg, 310, 13 + i * 26, value + '%', color, { 'text-anchor': 'end', 'font-size': 10, 'font-weight': 700 });
          add(svg, 'rect', { x: 160, y: 18 + i * 26, width: 150, height: 6, fill: RULE, 'fill-opacity': 0.6 });
          fill(svg, 18 + i * 26, value * 1.5, 6, color, 0.42 + i * 0.05);
        });
        out.say(config.choices[best].name, config.choices[best].why);
        out.meta.textContent = config.a.label + ' ' + state.a + '  ·  ' + config.b.label + ' ' + state.b + '  ·  fit ' + Math.round(scores[best]) + '%';
        out.formula.textContent = config.formula;
      }, 84);
    };
  }

  function makeThreshold(config) {
    return function (host) {
      var state = { signal: config.signal.defaultValue, impact: config.impact.defaultValue, cut: config.cut };
      var lanes = config.decisions.map(function (name) { return el('div', { class: 'cf-lane' }, [name]); });
      lab(host, config, state, [
        ['signal', config.signal.label, 0, 100, 1],
        ['impact', config.impact.label, 0, 100, 1],
        ['cut', config.thresholdLabel, 20, 80, 1]
      ], [el('div', { class: 'cf-lanes' }, lanes)], function (svg, out) {
        var value = Math.round(state.signal * config.signalWeight + state.impact * (1 - config.signalWeight) + 1e-9);
        var band = state.cut + config.escalationBand;
        var top = Math.min(99, band);
        var index = value < state.cut ? 0 : value < top ? 1 : 2;
        lanes.forEach(function (lane, laneIndex) { lane.classList.toggle('is-active', laneIndex === index); });
        flowIn(svg, [state.signal, state.impact], 36);
        gauge(svg, config.scoreLabel, value, index === 2 ? WARN : BP, [state.cut, top], [[0, state.cut, RULE], [state.cut, top, BP], [top, 100, WARN]]);
        out.say(config.decisions[index], config.reasons[index]);
        out.meta.textContent = config.signal.label + ' ' + state.signal + '  ·  ' + config.impact.label + ' ' + state.impact + '  ·  score ' + value + '  ·  threshold ' + state.cut;
        out.formula.textContent = config.formula;
      }, 68);
    };
  }

  LF.register({
    'google-00-gen-ai-limits': makeThreshold({
      title: 'FIG_G00 · Model Limit Mitigation Gate',
      hint: 'freshness and consequence decide the control',
      caption: 'Higher freshness need and higher decision consequence push a raw foundation model toward grounding and mandatory human review.',
      signal: { label: 'Freshness need', defaultValue: 65 },
      impact: { label: 'Consequence', defaultValue: 55 },
      signalWeight: 0.5,
      cut: 35,
      escalationBand: 30,
      thresholdLabel: 'Grounding threshold',
      scoreLabel: 'limit risk',
      decisions: ['Prompting only', 'Grounding + RAG', 'RAG + HITL gate'],
      reasons: [
        'Low freshness need and low consequence fit direct prompting with standard checks.',
        'Dynamic or private facts exceed the knowledge cutoff and require grounded retrieval.',
        'High-consequence decisions require grounded evidence plus human-in-the-loop approval.'
      ],
      formula: 'risk = 0.5 * freshness + 0.5 * consequence'
    }),
    'google-01-gemini-model-fit': makeDecision({
      title: 'FIG_G01 · Google Foundation Model Fit',
      hint: 'match modality and open-weight control',
      caption: 'Select the model family from workload modality and hosting control rather than defaulting to one model for every task.',
      a: { label: 'Visual / media focus', defaultValue: 30 },
      b: { label: 'Open-weight control', defaultValue: 35 },
      choices: [
        { name: 'Gemini', base: 72, a: -25, b: -30, why: 'Multimodal reasoning across text, code, docs, audio, and video.' },
        { name: 'Gemma', base: 52, a: -20, b: 42, why: 'Lightweight open weights for custom, edge, or isolated hosting.' },
        { name: 'Imagen / Veo', base: 46, a: 46, b: -45, why: 'Dedicated high-fidelity image (Imagen) or video (Veo) generation.' }
      ],
      formula: 'family = argmax(modality fit, hosting control)'
    }),
    'google-02-prompt-sampling': makeDecision({
      title: 'FIG_G02 · Prompt Pattern and Sampling Fit',
      hint: 'determinism and reasoning depth shape parameters',
      caption: 'High determinism calls for few-shot examples and low temperature; multi-step logic shifts to chaining, CoT, or ReAct.',
      a: { label: 'Determinism need', defaultValue: 70 },
      b: { label: 'Multi-step depth', defaultValue: 45 },
      choices: [
        { name: 'Few-shot (T<=0.2)', base: 64, a: 30, b: -15, why: 'Examples plus low temperature lock format and label consistency.' },
        { name: 'Chain / CoT / ReAct', base: 58, a: 10, b: 36, why: 'Decompose complex logic or interleave reasoning with tool calls.' },
        { name: 'Role (T=0.7-0.9)', base: 52, a: -35, b: -15, why: 'Higher temperature and role framing widen creative options.' }
      ],
      formula: 'pattern = f(determinism, multi-step depth)'
    }),
    'google-03-grounding-rag': makeDecision({
      title: 'FIG_G03 · Google Cloud Grounding Selector',
      hint: 'data tier and customization select the offering',
      caption: 'Private enterprise data uses Agent Search or RAG APIs; live public world data uses Grounding with Google Search.',
      a: { label: 'Private enterprise data', defaultValue: 75 },
      b: { label: 'Custom pipeline need', defaultValue: 35 },
      choices: [
        { name: 'Agent Search RAG', base: 64, a: 28, b: -28, why: 'Turnkey managed enterprise RAG with built-in indexing and ACLs.' },
        { name: 'RAG APIs', base: 54, a: 24, b: 38, why: 'Custom chunking, embeddings, and retrieval orchestration.' },
        { name: 'Google Search', base: 56, a: -42, b: -12, why: 'Real-time world data grounding with verifiable web citations.' }
      ],
      formula: 'offering = argmax(data tier, pipeline customization)'
    }),
    'google-04-eval-hitl-gate': makeThreshold({
      title: 'FIG_G04 · Evaluation and HITL Escalation Gate',
      hint: 'drift and consequence raise human oversight',
      caption: 'Low drift and low impact can deliver with citations; rising drift or high impact triggers sampled audits or mandatory HITL.',
      signal: { label: 'Drift / uncertainty', defaultValue: 45 },
      impact: { label: 'Decision impact', defaultValue: 65 },
      signalWeight: 0.3,
      cut: 30,
      escalationBand: 30,
      thresholdLabel: 'Audit threshold',
      scoreLabel: 'oversight score',
      decisions: ['Auto-approve', 'Sampled audit', 'Mandatory HITL'],
      reasons: [
        'Low drift and reversible impact allow automated delivery with source citations.',
        'Moderate risk requires weekly SME sampling plus automated eval checks.',
        'High consequence or quality drift requires mandatory human sign-off.'
      ],
      formula: 'oversight = 0.30 * drift + 0.70 * impact'
    }),
    'google-05-saif-governance': makeThreshold({
      title: 'FIG_G05 · SAIF and Privacy Governance Gate',
      hint: 'PII exposure and risk drive mandatory controls',
      caption: 'Sensitive records and high operational impact escalate from baseline IAM to pseudonymization, fairness audits, and full SAIF monitoring.',
      signal: { label: 'PII sensitivity', defaultValue: 60 },
      impact: { label: 'Regulatory impact', defaultValue: 65 },
      signalWeight: 0.5,
      cut: 30,
      escalationBand: 30,
      thresholdLabel: 'Privacy threshold',
      scoreLabel: 'governance load',
      decisions: ['Baseline IAM', 'Mask + Audit', 'Full SAIF Gate'],
      reasons: [
        'Public, low-risk data still requires least-privilege IAM and logging.',
        'Sensitive data requires anonymization or pseudonymization plus fairness checks.',
        'Regulated workloads require full SAIF controls, SCC monitoring, and named ownership.'
      ],
      formula: 'governance = 0.5 * PII + 0.5 * regulatory impact'
    })
  });
})();
