/* figures-google-certifications.js: interactive mechanism labs for the Google
   Cloud certification curriculum. Loads after lesson-figures.js and topic
   figure modules, then registers through window.LF. Vanilla ES5, no deps. */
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

  function stageRail(svg, steps, step) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var gap = 272 / (steps.length - 1);
    var end = 24 + step * gap;
    add(svg, 'path', { d: 'M24 30H296', stroke: RULE, 'stroke-width': 2 });
    add(svg, 'path', { d: 'M24 30H' + end, stroke: BP, 'stroke-width': 2 });
    steps.forEach(function (item, i) {
      var x = 24 + i * gap;
      var edge = i === 0 ? 'start' : i === steps.length - 1 ? 'end' : 'middle';
      add(svg, 'circle', { cx: x, cy: 30, r: 9, fill: i <= step ? BP : SURF, stroke: i <= step ? BP : RULE });
      txt(svg, x, 34, String(i + 1), i <= step ? BG : MUTE, STRONG);
      txt(svg, edge === 'start' ? 6 : edge === 'end' ? 314 : x, i % 2 ? 58 : 12, item.name, i === step ? BP : MUTE, { 'text-anchor': edge, 'font-weight': i === step ? 700 : 400 });
    });
    var ring = svgEl('circle', { r: 11, fill: 'none', stroke: BP, 'stroke-width': 2 });
    ring.appendChild(anim('transform', '1;1.9', 1.8, { type: 'scale' }));
    ring.appendChild(anim('opacity', '0.8;0', 1.8));
    svg.appendChild(svgEl('g', { transform: 'translate(' + end + ' 30)' }, [ring]));
    if (step) packet(svg, 'M24 30H' + end, 0.05, 0.55, 2.4);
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
        var top = Math.min(100, band);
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

  function makePipeline(config) {
    return function (host) {
      var state = { step: 0 };
      var id = LF.uid('cf-stages');
      lab(host, config, state, [['step', config.controlLabel, 0, config.steps.length - 1, 1]], [], function (svg, out) {
        stageRail(svg, config.steps, state.step);
        add(svg, 'desc', { id: id }).appendChild(document.createTextNode(config.steps.map(function (item, i) {
          return (i + 1) + '. ' + item.name + (i < state.step ? ' (verified)' : i === state.step ? ' (active)' : '');
        }).join(', ')));
        out.say(config.steps[state.step].name, config.steps[state.step].detail);
        out.meta.textContent = 'stage ' + (state.step + 1) + ' of ' + config.steps.length + '  ·  ' + config.formula;
      }, 64);
    };
  }

  function makeArchitectureReview(topic, metric, limit, budget, options) {
    return function (host) {
      var state = { limit: limit, budget: budget };
      var highestCost = Math.max.apply(null, options.map(function (option) { return option[2]; }));
      var highestValue = Math.max.apply(null, options.map(function (option) { return option[1]; }));
      var lanes = options.map(function () { return el('div', { class: 'cf-lane' }); });
      lab(host, {
        title: topic,
        hint: 'change the two hard limits',
        caption: 'Synthetic observations and estimates; no cloud resources are provisioned.'
      }, state, [
        ['limit', 'Maximum: ' + metric, 0, highestValue, 1],
        ['budget', 'Monthly budget (USD)', 0, highestCost, 100]
      ], [el('div', { class: 'cf-lanes' }, lanes)], function (svg, out) {
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        var choice = -1;
        var scale = 204 / highestCost;
        var marker = 35 + state.budget * scale;
        options.forEach(function (option, i) {
          var overLimit = option[1] > state.limit;
          var overBudget = option[2] > state.budget;
          var eligible = !overLimit && !overBudget;
          var reason = eligible ? 'eligible' : overLimit && overBudget ? 'fails both gates' :
            overLimit ? 'technical limit exceeded' : 'budget exceeded';
          if (eligible && (choice === -1 || option[2] < options[choice][2])) choice = i;
          lanes[i].textContent = option[0] + ': ' + option[1] + ' / $' + option[2] + ' — ' + reason;
          var y = 12 + 19 * i;
          txt(svg, 8, y + 8, String(i + 1), MUTE);
          add(svg, 'rect', { x: 35, y: y, width: option[2] * scale, height: 8, fill: eligible ? BP : WARN });
          txt(svg, 310, y + 8, '$' + option[2], MUTE, VALUE);
        });
        add(svg, 'path', { d: 'M' + marker + ' 5V65', stroke: INK, 'stroke-dasharray': '3 2' });
        lanes.forEach(function (lane, i) { lane.classList.toggle('is-active', i === choice); });
        out.say(choice === -1 ? 'No eligible design' : options[choice][0],
          choice === -1 ? 'Revisit requirements and evidence before approving a design.' : 'Lowest monthly cost among eligible designs.');
        out.meta.textContent = 'Budget marker: $' + state.budget + ' · ' + metric + ' limit: ' + state.limit;
        out.formula.textContent = 'eligible = observation ≤ limit and monthly cost ≤ budget';
      }, 70);
    };
  }

  var decisions = {
    'google-20-agent-patterns': {
      title: 'ORCHESTRATION TOPOLOGY', hint: 'change coupling and parallelism',
      a: { label: 'step coupling', defaultValue: 55 }, b: { label: 'parallel independence', defaultValue: 60 },
      choices: [
        { name: 'Single agent', base: 72, a: 24, b: -30, why: 'Keep one bounded ADK context when steps depend tightly on each other.' },
        { name: 'Sequential / graph', base: 75, a: 10, b: -6, why: 'Enforce fixed stage order and deterministic gates in workflow code.' },
        { name: 'Parallel + reducer', base: 56, a: -26, b: 38, why: 'Fan out independent specialists only with typed merge and partial-state rules.' }
      ],
      formula: 'topology fit balances dependency coupling against safe parallelism',
      caption: 'Start with a single agent or deterministic sequence; add parallel specialists only when tasks are independent.'
    },
    'google-22-enterprise-data': {
      title: 'GROUNDING SURFACE FIT', hint: 'change freshness and query structure',
      a: { label: 'custom RAG tuning', defaultValue: 45 }, b: { label: 'transactional / SQL need', defaultValue: 50 },
      choices: [
        { name: 'Agent Search', base: 76, a: -24, b: -20, why: 'Use managed enterprise search when document indexing and ACL grounding fit.' },
        { name: 'Agent Retrieval', base: 68, a: 34, b: -8, why: 'Use Vector Search / Agent Retrieval when custom embeddings and reranking matter.' },
        { name: 'Parameterized MCP', base: 60, a: -10, b: 36, why: 'Wrap BigQuery, Cloud SQL, or Firestore behind typed, bounded MCP tools.' }
      ],
      formula: 'grounding fit matches data shape, ACL trimming, and query determinism',
      caption: 'Pick managed search for enterprise docs, Agent Retrieval for custom RAG, and parameterized tools for SQL.'
    },
    'google-25-mcp-contract': {
      title: 'MCP DISCOVERY SCOPE', hint: 'change tool count and ambiguity',
      a: { label: 'exposed tools', defaultValue: 45 }, b: { label: 'request ambiguity', defaultValue: 50 },
      choices: [
        { name: 'Expose all', base: 68, a: -38, b: -12, why: 'Only viable for tiny read-only servers with clear intent.' },
        { name: 'Progressive discovery', base: 80, a: 22, b: 16, why: 'Expose 5 to 15 role-scoped tools through Agent Registry.' },
        { name: 'Fixed workflow', base: 62, a: -6, b: 26, why: 'Use deterministic steps when ambiguity is high and order is fixed.' }
      ],
      formula: 'selection quality drops as irrelevant tool schemas and ambiguity rise',
      caption: 'Role-scoped MCP catalogs and progressive discovery protect tool-selection accuracy and least privilege.'
    },
    'google-27-session-memory': {
      title: 'STATE TIER SELECTION', hint: 'change durability and latency sensitivity',
      a: { label: 'cross-session recall', defaultValue: 55 }, b: { label: 'low-latency cache need', defaultValue: 45 },
      choices: [
        { name: 'Sessions + Firestore', base: 72, a: -12, b: -18, why: 'Use managed Sessions for active turns and Firestore for auditable checkpoints.' },
        { name: 'Memory Bank', base: 68, a: 34, b: -14, why: 'Use Memory Bank to extract and retrieve durable user facts across sessions.' },
        { name: 'Memorystore Redis', base: 60, a: -22, b: 36, why: 'Use Redis for sub-millisecond idempotency keys and ephemeral TTL locks.' }
      ],
      formula: 'state tier matches recall horizon, consistency, and latency budget',
      caption: 'Separate ephemeral turn state, cross-session Memory Bank facts, and fast TTL caches with verified tenant keys.'
    },
    'google-30-runtime-choice': {
      title: 'GOOGLE CLOUD RUNTIME FIT', hint: 'change custom container and GPU needs',
      a: { label: 'custom container / MCP', defaultValue: 45 }, b: { label: 'GPU / sandbox control', defaultValue: 35 },
      choices: [
        { name: 'Agent Runtime', base: 78, a: -22, b: -28, why: 'Default for ADK agents needing managed scaling, Sessions, Memory Bank, and tracing.' },
        { name: 'Cloud Run', base: 68, a: 32, b: -16, why: 'Best for standalone MCP servers, polyglot containers, and canary traffic splits.' },
        { name: 'GKE', base: 56, a: 12, b: 40, why: 'Choose GKE for GPU-backed OSS models or gVisor-isolated coding sandboxes.' }
      ],
      formula: 'runtime choice balances managed agent features against container and GPU control',
      caption: 'Pick Agent Runtime for managed ADK, Cloud Run for MCP gateways, and GKE for GPUs or custom sandboxes.'
    },
    'google-32-eval-rubric': {
      title: 'EVALUATION LAYER FIT', hint: 'change invariant strictness and nuance',
      a: { label: 'hard invariant need', defaultValue: 65 }, b: { label: 'open-ended prose nuance', defaultValue: 50 },
      choices: [
        { name: 'Trajectory assertions', base: 76, a: 26, b: -20, why: 'Enforce 100% pass on required tool order, schemas, and safety bounds.' },
        { name: 'Calibrated autorater', base: 68, a: -14, b: 32, why: 'Use Gen AI Evaluation Service rubrics aligned to human raters for prose quality.' },
        { name: 'Held-out + adversarial', base: 70, a: 12, b: 14, why: 'Gate promotion on unseen and adversarial splits to stop prompt overfitting.' }
      ],
      formula: 'release confidence combines deterministic trajectory gates with calibrated rubrics',
      caption: 'Never judge an agent by final prose alone; grade both tool trajectory and calibrated response quality.'
    }
  };

  var thresholds = {
    'google-23-coding-sandbox': ['CODING SANDBOX RISK', 'untrusted code exposure', 'credential sensitivity', ['Antigravity sandbox', 'Cloud Workstations', 'GKE isolated pod'], ['Local workspace sandbox handles bounded edits with no prod secrets.', 'Use VPC-isolated Cloud Workstations for interactive enterprise sessions.', 'Run headless builds and patches in ephemeral GKE sandboxes with egress deny.']],
    'google-31-cloud-run-scale': ['CLOUD RUN CANARY RISK', 'concurrency load', 'change blast radius', ['Direct promotion', '10% canary split', 'Hold + rollback'], ['Low load and minor config change can promote after staging checks.', 'Route 10% traffic to the new revision and watch latency and error SLOs.', 'High load or schema break: hold promotion and keep traffic on prior revision.']],
    'google-34-cost-rollout': ['COST & ROLLOUT RISK', 'token burn spike', 'canary error delta', ['Promote canary', 'Hold at 10% + cache', 'Auto rollback'], ['Within latency and spend SLOs; safe to step up traffic gradually.', 'Enable context caching and hold canary traffic while monitoring burn rate.', 'SLO or spend cap breached; roll back immediately to prior stable revision.']],
    'google-35-identity-pab': ['IDENTITY BLAST RADIUS', 'role breadth', 'cross-project reach', ['Least-privilege OK', 'Attach PAB ceiling', 'Block + VPC-SC'], ['Dedicated Agent Identity with narrow dataset roles and caller intersection.', 'Add Principal Access Boundary to cap maximum reachable projects.', 'Broad role or exfiltration path detected; enforce PAB and VPC Service Controls.']],
    'google-36-model-armor': ['INJECTION & PII RISK', 'untrusted retrieval input', 'PII / secret exposure', ['Standard template', 'Model Armor + DLP', 'Block + HITL gate'], ['Low untrusted input; enforce baseline Model Armor ingress screening.', 'Screen both user prompts and retrieved chunks with Model Armor and Cloud DLP.', 'High injection or PII exposure; block mutation and require deterministic callback + HITL.']]
  };

  var pipelines = {
    'google-21-low-code-workflow': ['LOW-CODE STATE GRAPH', 'workflow stage', ['Greeting', 'Verify', 'Policy', 'Fulfill', 'Fallback'], ['Match intent and initialize session parameters.', 'Collect required verification slots before leaving page.', 'Evaluate deterministic transition routes against tool output.', 'Execute bounded fulfillment only after verification passes.', 'Route no-match or tool-error retries to human escalation.']],
    'google-24-skills-precedence': ['CUSTOMIZATION PRECEDENCE', 'authority layer', ['Hooks', 'Task', 'Repo rules', 'Skill', 'Defaults'], ['Blocking pre-tool and post-tool hooks enforce hard invariants.', 'Explicit authorized task instructions guide current scope.', 'Concise always-on repository rules set project invariants.', 'On-demand versioned skills from Skill Registry load procedures.', 'Global user preferences apply only when nothing above overrides.']],
    'google-26-adk-lifecycle': ['ADK CALLBACK RAIL', 'lifecycle hook', ['before_model', 'LlmAgent', 'before_tool', 'Tool / MCP', 'after_tool'], ['Inspect prompt context, redact PII, and enforce input policy.', 'Run routed model tier (SLM/Flash for triage, LLM for planning).', 'Enforce spend caps, OAuth scopes, and approval gates deterministically.', 'Execute scoped backend tool or MCP server with strict schema.', 'Validate tool response schema and sanitize fields before model context.']],
    'google-28-multimodal-pipeline': ['MULTIMODAL INTAKE RAIL', 'pipeline stage', ['GCS URI', 'Budget gate', 'Gemini', 'Schema check', 'Provenance'], ['Pass gs:// Cloud Storage URI rather than inline base64 blobs.', 'Enforce MIME, file size, video FPS, and PDF page-chunk limits.', 'Run Gemini multimodal extraction with strict response_schema.', 'Validate semantic invariants in code with bounded repair retries.', 'Attach page_number or timestamp_range_sec before downstream use.']],
    'google-29-a2a-handoff': ['A2A TASK LIFECYCLE', 'delegation stage', ['Registry', 'Agent Card', 'working', 'input-required', 'completed'], ['Discover approved peer agents through Agent Registry.', 'Verify HTTPS endpoint, advertised skills, and OAuth 2.0 scopes.', 'Submit task with Agent Identity and bounded delegation depth.', 'Pause cleanly when remote agent requests missing context or approval.', 'Consume typed artifacts or handle typed failure without hanging.']],
    'google-33-trace-debug': ['TRACE-TO-REGRESSION LOOP', 'debug stage', ['Trace ID', 'Span tree', 'Localize', 'Anonymize', 'CI gate'], ['Propagate W3C traceparent across ADK, Agent Search, MCP, and A2A.', 'Inspect Cloud Trace spans with PII redacted before export.', 'Separate retrieval, model, tool, and infrastructure faults.', 'Convert the incident into a minimal anonymized regression case.', 'Run unit and trajectory evals as a blocking Cloud Build check.']],
    'google-37-governance-audit': ['GOVERNANCE & HITL RAIL', 'control stage', ['Classify', 'Payload hash', 'HITL sign', 'Audit lock', 'Kill switch'], ['Score action blast radius (read-only vs. reversible vs. irreversible).', 'Bind approval request to exact tool payload hash and short TTL.', 'Require verified human approver before executing high-impact mutation.', 'Write Admin Activity and Data Access trails to retention-locked storage.', 'Keep Agent Registry / IAM deny kill switch ready in <= 60 seconds.']],
    'google-38-capstone-adk-mcp': ['CAPSTONE GO-LIVE GATES', 'domain gate', ['Data/ACL', 'Skills/CI', 'ADK/MCP', 'Eval/Run', 'Sec/Gov'], ['Agent Search query-time ACLs, GCS URIs, and Agent Registry entry.', 'Pinned Skill Registry versions, sandboxed CI, and blocking hooks.', 'ADK callbacks, tiered models, tenant memory, strict MCP, and A2A.', 'Agent Runtime + authenticated Cloud Run MCP, Cloud Trace, and evals.', 'Agent Identity, PAB, VPC-SC, Model Armor, DLP, HITL, and kill switch.']]
  };

  var figures = {};
  Object.keys(decisions).forEach(function (id) { figures[id] = makeDecision(decisions[id]); });
  Object.keys(thresholds).forEach(function (id) {
    var t = thresholds[id];
    figures[id] = makeThreshold({
      title: t[0], hint: 'move exposure, sensitivity, and cutoff', scoreLabel: 'risk score',
      signal: { label: t[1], defaultValue: 55 }, impact: { label: t[2], defaultValue: 60 },
      thresholdLabel: 'isolation cutoff', cut: 45, signalWeight: 0.5, escalationBand: 25,
      decisions: t[3], reasons: t[4], formula: 'risk = 0.5 * exposure + 0.5 * sensitivity',
      caption: 'Boundary controls belong in the runtime sandbox, never only in the prompt.'
    });
  });
  Object.keys(pipelines).forEach(function (id) {
    var p = pipelines[id];
    figures[id] = makePipeline({
      title: p[0], hint: 'step through the lifecycle', controlLabel: p[1],
      steps: p[2].map(function (name, i) { return { name: name, detail: p[3][i] }; }),
      formula: 'deterministic stages keep invariants outside model memory',
      caption: 'Inspect each stage in order to see what must hold before moving forward.'
    });
  });

  LF.register(figures);
  LF.register({
    'google-60-architecture-requirements-and-tradeoffs': makeArchitectureReview('Design and planning', 'Recovery time (min)', 45, 6500, [
      ['Restore from backup', 90, 3200], ['Warm standby', 35, 4800], ['Active-active', 10, 9300]
    ]),
    'google-61-hybrid-infrastructure-and-ai-workloads': makeArchitectureReview('Infrastructure provisioning', 'Backlog drain time (min)', 50, 5100, [
      ['Spot-only workers', 95, 2300], ['Baseline plus elastic pool', 42, 3900], ['All reserved capacity', 23, 6800]
    ]),
    'google-62-cloud-trust-boundaries-and-compliance': makeArchitectureReview('Security and compliance', 'Unapproved access paths', 0, 5000, [
      ['Shared broad roles', 4, 2700], ['Scoped identities and perimeter', 0, 4100], ['Dedicated isolated stack', 0, 6400]
    ]),
    'google-63-process-optimization-and-cost': makeArchitectureReview('Process optimization', 'Cost per 1,000 successful jobs (USD)', 38, 5500, [
      ['Manual review for every job', 52, 7800], ['Risk-tiered review', 34, 5100], ['Replatform the entire workflow', 26, 3900]
    ]),
    'google-64-migration-and-implementation-gates': makeArchitectureReview('Implementation', 'Unreconciled records', 0, 4800, [
      ['Immediate write cutover', 42, 1900], ['Replication and reconciliation', 0, 3900], ['Multi-month dual operation', 0, 6900]
    ]),
    'google-65-reliability-and-operations': makeArchitectureReview('Operations excellence', 'Failed requests per 10,000', 10, 5200, [
      ['Global release at once', 34, 2600], ['Bounded canary and rollback', 8, 4300], ['Parallel full production stacks', 3, 6200]
    ]),
    'google-66-cloud-architecture-packet-capstone': makeArchitectureReview('Architecture review', 'Minutes to tested service restoration', 60, 7500, [
      ['Backup-only recovery', 110, 3500], ['Warm regional recovery', 44, 5700], ['Active-active topology', 20, 9900]
    ])
  });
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
    }),
    'google-30-product-selection': makeDecision({
      title: 'FIG_G30 · Google Cloud Gen AI Product Tier',
      hint: 'match customization need and engineering capacity',
      caption: 'Use Workspace with Gemini or Gemini Enterprise when off-the-shelf SaaS fits; move to Agent Platform only when custom APIs or pipelines are needed.',
      a: { label: 'Customization need', defaultValue: 40 },
      b: { label: 'Engineering capacity', defaultValue: 45 },
      choices: [
        { name: 'Workspace / NB', base: 74, a: -42, b: -26, why: 'Turnkey productivity and source-grounded research with zero custom code.' },
        { name: 'Gemini Ent. / APIs', base: 62, a: 8, b: 6, why: 'Enterprise search, no-code agents, or pre-trained APIs with minimal engineering.' },
        { name: 'Agent Platform', base: 44, a: 44, b: 36, why: 'Custom multimodal apps, bespoke RAG APIs, and governed production endpoints.' }
      ],
      formula: 'tier = argmax(customization fit, engineering capacity)'
    }),
    'google-31-use-case-priority': makeDecision({
      title: 'FIG_G31 · Use-Case Portfolio Classifier',
      hint: 'impact and data readiness decide launch order',
      caption: 'Ship high-impact, data-ready workflows as quick wins first; remediate data hygiene before funding complex strategic bets.',
      a: { label: 'Business impact', defaultValue: 75 },
      b: { label: 'Data readiness', defaultValue: 70 },
      choices: [
        { name: 'Quick Win', base: 54, a: 28, b: 34, why: 'High business value with clean, governed data ready to ship in Wave 1.' },
        { name: 'Fix Data First', base: 56, a: 20, b: -44, why: 'Strong value but stale or unowned data must be cleaned before launch.' },
        { name: 'Defer / Non-GenAI', base: 52, a: -38, b: -10, why: 'Low impact or deterministic rules belong in standard software or later waves.' }
      ],
      formula: 'bucket = f(business impact, data readiness)'
    }),
    'google-32-adoption-change': makeThreshold({
      title: 'FIG_G32 · Adoption & Change Readiness Gate',
      hint: 'sponsorship and enablement determine rollout readiness',
      caption: 'Weak policy or training stalls pilots and invites shadow AI; strong sponsorship and role-based enablement unlock broad rollout.',
      signal: { label: 'Training & champions', defaultValue: 65 },
      impact: { label: 'Policy & sponsorship', defaultValue: 70 },
      signalWeight: 0.45,
      cut: 35,
      escalationBand: 30,
      thresholdLabel: 'Pilot readiness',
      scoreLabel: 'adoption readiness',
      decisions: ['Hold (shadow AI risk)', 'Pilot cohort only', 'Scale across org'],
      reasons: [
        'Missing acceptable-use rules or training exposes the org to shadow AI and stalled pilots.',
        'Core sponsorship is present; validate prompt libraries with a pilot cohort and champions.',
        'Policy, approved tools, role-based training, and feedback loops support broad rollout.'
      ],
      formula: 'readiness = 0.45 * enablement + 0.55 * sponsorship'
    }),
    'google-33-business-value': makeThreshold({
      title: 'FIG_G33 · Business Value & FinOps Viability',
      hint: 'acceptance rate and cost discipline drive net ROI',
      caption: 'Technical quality only delivers net ROI when frontline acceptance is high and model-tier FinOps controls keep TCO bounded.',
      signal: { label: 'Draft acceptance', defaultValue: 72 },
      impact: { label: 'FinOps efficiency', defaultValue: 68 },
      signalWeight: 0.5,
      cut: 35,
      escalationBand: 30,
      thresholdLabel: 'Viability cut',
      scoreLabel: 'ROI score',
      decisions: ['Negative ROI (rework)', 'Break-even (optimize)', 'Positive net ROI'],
      reasons: [
        'Low acceptance or unoptimized token spend prevents recovering operating costs.',
        'Workflow shows promise; route routine calls to Flash and trim context to hit target payback.',
        'Strong frontline adoption and FinOps guardrails deliver clear net monthly value.'
      ],
      formula: 'roi = 0.50 * acceptance + 0.50 * finops efficiency'
    }),
    'google-34-leader-capstone': makeThreshold({
      title: 'FIG_G34 · Executive Rollout Board Gate',
      hint: 'governance maturity and value proof unlock funding',
      caption: 'Board approval requires both verified SAIF/HITL governance and measurable wave-level business value.',
      signal: { label: 'SAIF & HITL maturity', defaultValue: 75 },
      impact: { label: 'Value & KPI proof', defaultValue: 72 },
      signalWeight: 0.5,
      cut: 35,
      escalationBand: 30,
      thresholdLabel: 'Board gate',
      scoreLabel: 'readiness score',
      decisions: ['Remediate gaps', 'Conditional Wave 1', 'Board-ready rollout'],
      reasons: [
        'Unresolved SAIF, privacy, or baseline KPI gaps block executive sign-off.',
        'Approve a bounded Wave 1 pilot while completing security and ROI exit gates.',
        'All four domains—product fit, evals, SAIF governance, and ROI—clear board review.'
      ],
      formula: 'board = 0.50 * governance + 0.50 * value proof'
    }),
    'google-40-project-setup': makePipeline({
      title: 'FIG_G40 · Set Up Projects, Billing, and Quotas',
      hint: 'inspect evidence at each stage',
      caption: 'Make a new project deployable without turning a budget alert into a spending guarantee.',
      controlLabel: 'Review stage',
      formula: 'Scope → Billing → Readiness',
      steps: [
        { name: 'Scope', detail: 'Place the project in the lab folder and verify inherited organization policy.' },
        { name: 'Billing', detail: 'Link the approved payer; configure alerts and export separately.' },
        { name: 'Readiness', detail: 'Check API enablement, regional support, and quota headroom.' }
      ]
    }),
    'google-41-compute-fit': makePipeline({
      title: 'FIG_G41 · Choose and Deploy Google Cloud Compute',
      hint: 'inspect evidence at each stage',
      caption: 'Choose the smallest platform that satisfies the workload requirements.',
      controlLabel: 'Review stage',
      formula: 'Interface → Platform → Release',
      steps: [
        { name: 'Interface', detail: 'Name the required interface: VM, Kubernetes API, HTTP, event handler, or managed agent.' },
        { name: 'Platform', detail: 'Select the least infrastructure that meets the requirement.' },
        { name: 'Release', detail: 'Check the deployable artifact, event handling, and rollout target.' }
      ]
    }),
    'google-42-data-placement': makePipeline({
      title: 'FIG_G42 · Plan and Deploy Storage and Data Services',
      hint: 'inspect evidence at each stage',
      caption: 'Choose data services from access patterns and prove how data will land and recover.',
      controlLabel: 'Review stage',
      formula: 'Pattern → Placement → Recovery',
      steps: [
        { name: 'Pattern', detail: 'Identify access shape, latency, transaction semantics, and retention.' },
        { name: 'Placement', detail: 'Choose the product and compatible source and destination locations.' },
        { name: 'Recovery', detail: 'Verify a retained copy can restore the dataset.' }
      ]
    }),
    'google-43-network-plan': makePipeline({
      title: 'FIG_G43 · Implement Networking and Review Infrastructure as Code',
      hint: 'inspect evidence at each stage',
      caption: 'Trace routes and trust boundaries before applying a network plan.',
      controlLabel: 'Review stage',
      formula: 'Addressing → Policy → Plan',
      steps: [
        { name: 'Addressing', detail: 'Reserve non-overlapping regional subnets before workloads consume addresses.' },
        { name: 'Policy', detail: 'Check routes, ingress target, and intended clients.' },
        { name: 'Plan', detail: 'Review the proposed diff before applying it to the correct project.' }
      ]
    }),
    'google-44-operations': makePipeline({
      title: 'FIG_G44 · Operate and Troubleshoot Google Cloud Services',
      hint: 'inspect evidence at each stage',
      caption: 'Turn symptoms into a safe rollback, recovery, or escalation decision.',
      controlLabel: 'Review stage',
      formula: 'Observe → Isolate → Act',
      steps: [
        { name: 'Observe', detail: 'Compare revision and baseline metrics, resource events, and service health.' },
        { name: 'Isolate', detail: 'Determine whether the problem is workload-specific, shared, or a monitoring gap.' },
        { name: 'Act', detail: 'Rollback, escalate, or investigate; preserve evidence and verify recovery.' }
      ]
    }),
    'google-45-iam': makePipeline({
      title: 'FIG_G45 · Manage IAM and Keyless Workload Identity',
      hint: 'inspect evidence at each stage',
      caption: 'Grant each identity only the operations and scope it needs.',
      controlLabel: 'Review stage',
      formula: 'Principals → Resources → Credentials',
      steps: [
        { name: 'Principals', detail: 'Separate deployer, trusted caller, and runtime service account.' },
        { name: 'Resources', detail: 'Grant only the necessary role on each specific resource.' },
        { name: 'Credentials', detail: 'Use short-lived tokens and check inherited bindings.' }
      ]
    }),
    'google-100-org-policy': makePipeline({
      title: 'FIG_G100 · Environment boundaries',
      hint: 'inspect evidence at each stage',
      caption: 'Review destructive changes and restoration evidence before apply.',
      controlLabel: 'Review stage',
      formula: 'Hierarchy → Identity → Plan',
      steps: [
        { name: 'Hierarchy', detail: 'Place inference and retrieval in service projects and name the inherited residency policy.' },
        { name: 'Identity', detail: 'Separate staging from production deployment authority.' },
        { name: 'Plan', detail: 'Review destructive changes and restoration evidence before apply.' }
      ]
    }),
    'google-101-supply-chain': makePipeline({
      title: 'FIG_G101 · Artifact promotion',
      hint: 'inspect evidence at each stage',
      caption: 'Require a target-specific approval and enforce the admission policy.',
      controlLabel: 'Review stage',
      formula: 'Build → Attest → Promote',
      steps: [
        { name: 'Build', detail: 'Test the serving image with its packaged weights and record the image digest.' },
        { name: 'Attest', detail: 'Attach evidence to that same digest without exposing runtime secrets.' },
        { name: 'Promote', detail: 'Require a target-specific approval and enforce the admission policy.' }
      ]
    }),
    'google-102-progressive-release': makePipeline({
      title: 'FIG_G102 · Progressive release',
      hint: 'inspect evidence at each stage',
      caption: 'Advance, hold, or restore the previous compatible version.',
      controlLabel: 'Review stage',
      formula: 'Qualify → Expose → Decide',
      steps: [
        { name: 'Qualify', detail: 'Pair retrieval-ranker qualification with application and infrastructure evidence.' },
        { name: 'Expose', detail: 'Set the canary cohort, sample floor, retrieval recall, and latency guardrails.' },
        { name: 'Decide', detail: 'Advance, hold, or restore the previous compatible version.' }
      ]
    }),
    'google-103-error-budget': makePipeline({
      title: 'FIG_G103 · Reliability decision',
      hint: 'inspect evidence at each stage',
      caption: 'Choose a bounded response and check the same user-facing signal.',
      controlLabel: 'Review stage',
      formula: 'Measure → Budget → Mitigate',
      steps: [
        { name: 'Measure', detail: 'Count eligible RAG requests that return grounded answers on time.' },
        { name: 'Budget', detail: 'Compare observed bad events to the allowed error budget.' },
        { name: 'Mitigate', detail: 'Choose a bounded response and check the same user-facing signal.' }
      ]
    }),
    'google-104-correlated-telemetry': makePipeline({
      title: 'FIG_G104 · Telemetry correlation',
      hint: 'inspect evidence at each stage',
      caption: 'Check competing explanations and route a useful alert.',
      controlLabel: 'Review stage',
      formula: 'Scope → Correlate → Verify',
      steps: [
        { name: 'Scope', detail: 'Use metrics to isolate revision, route, and time window.' },
        { name: 'Correlate', detail: 'Join inference-gateway logs with retrieval and generation spans by trace ID.' },
        { name: 'Verify', detail: 'Check competing explanations and route a useful alert.' }
      ]
    }),
    'google-105-unit-economics': makePipeline({
      title: 'FIG_G105 · Unit cost',
      hint: 'inspect evidence at each stage',
      caption: 'Revert or continue with a defined and measurable exit condition.',
      controlLabel: 'Review stage',
      formula: 'Normalize → Guard → Decide',
      steps: [
        { name: 'Normalize', detail: 'Compare serving and accelerator spend per accepted grounded answer.' },
        { name: 'Guard', detail: 'Check answer latency, groundedness, and interruption tolerance before accepting savings.' },
        { name: 'Decide', detail: 'Revert or continue with a defined and measurable exit condition.' }
      ]
    }),
    'google-119-release-capstone': makePipeline({
      title: 'FIG_G119 · Release review',
      hint: 'inspect evidence at each stage',
      caption: 'Rehearse the named rollback and capture recovery evidence.',
      controlLabel: 'Review stage',
      formula: 'Qualify → Canary → Recover',
      steps: [
        { name: 'Qualify', detail: 'Confirm staging digest, approvals, and runtime boundaries.' },
        { name: 'Canary', detail: 'Verify groundedness, retrieval quality, latency, and unit cost at bounded exposure.' },
        { name: 'Recover', detail: 'Rehearse the named rollback and capture recovery evidence.' }
      ]
    }),
    'google-46-mcp-release': makePipeline({
      title: 'FIG_G46 · Ship an Authenticated MCP Service on Cloud Run',
      hint: 'inspect evidence at each stage',
      caption: 'Rehearse a bounded release from project setup through verified teardown.',
      controlLabel: 'Review stage',
      formula: 'Deploy → Verify → Tear down',
      steps: [
        { name: 'Deploy', detail: 'Pin the image, attach a restricted runtime identity, and bound scaling and cost exposure.' },
        { name: 'Verify', detail: 'Verify anonymous rejection, authenticated discovery and tool invocation, and the alert path.' },
        { name: 'Tear down', detail: 'Rehearse rollback and reconcile the final inventory to zero lab resources.' }
      ]
    }),
    'google-120-data-system-design': makePipeline({
      title: 'FIG_G120 · Design contract',
      hint: 'inspect evidence at each stage',
      caption: 'Restore to an isolated target and measure actual recovery against both limits.',
      controlLabel: 'Review stage',
      formula: 'Boundary → Identity → Recovery',
      steps: [
        { name: 'Boundary', detail: 'Set the permitted geography and recovery limits for fraud training data.' },
        { name: 'Identity', detail: 'Give the processing identity only source read and destination write access.' },
        { name: 'Recovery', detail: 'Restore to an isolated target and measure actual recovery against both limits.' }
      ]
    }),
    'google-121-data-migration-validation': makePipeline({
      title: 'FIG_G121 · Migration gates',
      hint: 'inspect evidence at each stage',
      caption: 'Pause writes only after lag and reconciliation pass; keep a rollback target.',
      controlLabel: 'Review stage',
      formula: 'Snapshot → Catch up → Cut over',
      steps: [
        { name: 'Snapshot', detail: 'Record the source snapshot and its change-log position.' },
        { name: 'Catch up', detail: 'Replay changes from the snapshot boundary and reconcile by stable key.' },
        { name: 'Cut over', detail: 'Pause writes only after lag and reconciliation pass; keep a rollback target.' }
      ]
    }),
    'google-122-batch-data-pipelines': makePipeline({
      title: 'FIG_G122 · Batch commit',
      hint: 'inspect evidence at each stage',
      caption: 'Replace the intended output partition so a repeated run is idempotent.',
      controlLabel: 'Review stage',
      formula: 'Stage → Validate → Publish',
      steps: [
        { name: 'Stage', detail: 'Record input generations in a manifest before transforming any rows.' },
        { name: 'Validate', detail: 'Quarantine rejected examples and reconcile row and token counts before training.' },
        { name: 'Publish', detail: 'Replace the intended output partition so a repeated run is idempotent.' }
      ]
    }),
    'google-123-streaming-data-pipelines': makePipeline({
      title: 'FIG_G123 · Stream decisions',
      hint: 'inspect evidence at each stage',
      caption: 'Route late events beyond the horizon to a separate correction path.',
      controlLabel: 'Review stage',
      formula: 'Window → Deduplicate → Correct',
      steps: [
        { name: 'Window', detail: 'Build the recommendation feature using interaction time, not worker wall time.' },
        { name: 'Deduplicate', detail: 'Deduplicate with stable event IDs within the modeled retention horizon.' },
        { name: 'Correct', detail: 'Route late events beyond the horizon to a separate correction path.' }
      ]
    }),
    'google-124-data-storage-selection': makePipeline({
      title: 'FIG_G124 · Storage fit',
      hint: 'inspect evidence at each stage',
      caption: 'Compare read, write, compute, and retention charges after filtering by capability.',
      controlLabel: 'Review stage',
      formula: 'Access → Constraints → Economics',
      steps: [
        { name: 'Access', detail: 'Separate keyed feature reads, inference-log scans, and model artifact reads.' },
        { name: 'Constraints', detail: 'Reject services that cannot honor data location, transaction, or latency needs.' },
        { name: 'Economics', detail: 'Compare read, write, compute, and retention charges after filtering by capability.' }
      ]
    }),
    'google-125-warehouse-and-lake-design': makePipeline({
      title: 'FIG_G125 · Data layers',
      hint: 'inspect evidence at each stage',
      caption: 'Catalog owner, classification, lineage, and access for each published dataset.',
      controlLabel: 'Review stage',
      formula: 'Land → Curate → Discover',
      steps: [
        { name: 'Land', detail: 'Land immutable objects and preserve source generations for replay.' },
        { name: 'Curate', detail: 'Join inference requests to model versions without inflating token totals.' },
        { name: 'Discover', detail: 'Catalog owner, classification, lineage, and access for each published dataset.' }
      ]
    }),
    'google-126-analytics-and-data-sharing': makePipeline({
      title: 'FIG_G126 · Serving gates',
      hint: 'inspect evidence at each stage',
      caption: 'Publish the governed dataset without granting access to the raw source.',
      controlLabel: 'Review stage',
      formula: 'Measure → Authorize → Share',
      steps: [
        { name: 'Measure', detail: 'Compare bytes and elapsed time for selective and broad queries.' },
        { name: 'Authorize', detail: 'Apply masking and authorized views according to the consumer contract.' },
        { name: 'Share', detail: 'Publish partner evaluation counts without granting access to raw prompts.' }
      ]
    }),
    'google-127-data-for-ml-and-rag': makePipeline({
      title: 'FIG_G127 · ML and RAG lineage',
      hint: 'inspect evidence at each stage',
      caption: 'Version datasets, split definitions, and document indexes together.',
      controlLabel: 'Review stage',
      formula: 'Snapshot → Filter → Publish',
      steps: [
        { name: 'Snapshot', detail: 'Select only feature records visible at prediction time.' },
        { name: 'Filter', detail: 'Keep document provenance and access rules on each retrieval unit.' },
        { name: 'Publish', detail: 'Version datasets, split definitions, and document indexes together.' }
      ]
    }),
    'google-128-data-workload-operations': makePipeline({
      title: 'FIG_G128 · Incident decisions',
      hint: 'inspect evidence at each stage',
      caption: 'Restore a known version, replay affected partitions, and verify downstream freshness.',
      controlLabel: 'Review stage',
      formula: 'Observe → Diagnose → Recover',
      steps: [
        { name: 'Observe', detail: 'Read freshness and volume against the named data-product indicators.' },
        { name: 'Diagnose', detail: 'Separate warehouse queueing and GPU delays from a missing input shard.' },
        { name: 'Recover', detail: 'Restore a known version, replay affected partitions, and verify downstream freshness.' }
      ]
    }),
    'google-139-data-platform-capstone': makePipeline({
      title: 'FIG_G139 · Release gates',
      hint: 'inspect evidence at each stage',
      caption: 'Only release when every evidence gate passes; otherwise preserve the previous version.',
      controlLabel: 'Review stage',
      formula: 'Replay → Restore → Release',
      steps: [
        { name: 'Replay', detail: 'Check a repeated batch and deduplicated stream against expected output.' },
        { name: 'Restore', detail: 'Prove isolated recovery, reconcile counts, and verify consumer access.' },
        { name: 'Release', detail: 'Check allowed and revoked RAG chunks on the candidate index before switching.' }
      ]
    })
  });
  LF.register({
    'google-80-lifecycle': makePipeline({
      title: "Plan a Production ML Project",
      hint: 'inspect the evidence at each stage',
      caption: "Turn a business decision into measurable release criteria.",
      controlLabel: 'Review stage',
      formula: 'Decision → Baseline → Gates → Owner',
      steps: [
        { name: "Decision", detail: "State which action the score changes and when it must arrive." },
        { name: "Baseline", detail: "Compare against the current rule on the same holdout." },
        { name: "Gates", detail: "Check model improvement, subgroup quality, and service latency independently." },
        { name: "Owner", detail: "Assign approval, monitoring, and a safe fallback before launch." }
      ]
    }),
    'google-81-low-code': makePipeline({
      title: "Choose Low-Code Models and AI APIs",
      hint: 'inspect the evidence at each stage',
      caption: "Start with the smallest managed solution that meets the task.",
      controlLabel: 'Review stage',
      formula: 'Task → Data → Fit → Measure',
      steps: [
        { name: "Task", detail: "Separate prediction, extraction, and generation." },
        { name: "Data", detail: "Locate labeled data and determine where it can be processed." },
        { name: "Fit", detail: "Match the narrowest managed product to the requirements." },
        { name: "Measure", detail: "Evaluate output quality, latency, and cost with representative samples." }
      ]
    }),
    'google-82-data-lineage': makePipeline({
      title: "Prepare ML Data and Track Experiments",
      hint: 'inspect the evidence at each stage',
      caption: "Make training snapshots and model comparisons reproducible.",
      controlLabel: 'Review stage',
      formula: 'Ingest → Join → Compare → Record',
      steps: [
        { name: "Ingest", detail: "Register inputs, permissions, and valid event times." },
        { name: "Join", detail: "Only join values that were available at each prediction time." },
        { name: "Compare", detail: "Compare candidates on an identical split and metric." },
        { name: "Record", detail: "Record dataset, code, parameters, and model lineage." }
      ]
    }),
    'google-83-training': makePipeline({
      title: "Scale Training and Tune Models",
      hint: 'inspect the evidence at each stage',
      caption: "Choose model complexity and hardware from observed bottlenecks.",
      controlLabel: 'Review stage',
      formula: 'Baseline → Profile → Scale → Tune',
      steps: [
        { name: "Baseline", detail: "Establish quality and cost with a small repeatable run." },
        { name: "Profile", detail: "Measure memory, accelerator utilization, and reader throughput." },
        { name: "Scale", detail: "Change input throughput, precision, or parallelism to match the bottleneck." },
        { name: "Tune", detail: "Tune against validation metrics and reserve the final test set." }
      ]
    }),
    'google-84-serving': makePipeline({
      title: "Serve, Scale, and Roll Back Models",
      hint: 'inspect the evidence at each stage',
      caption: "Test inference capacity and rollout safety before moving traffic.",
      controlLabel: 'Review stage',
      formula: 'Package → Load test → Canary → Rollback',
      steps: [
        { name: "Package", detail: "Version model, dependencies, and the feature contract together." },
        { name: "Load test", detail: "Measure sustained per-replica throughput under the latency objective." },
        { name: "Canary", detail: "Observe the candidate on a small randomized share before expanding." },
        { name: "Rollback", detail: "Route back to a known healthy version when guardrails are breached." }
      ]
    }),
    'google-85-pipeline': makePipeline({
      title: "Orchestrate ML Pipelines and Retraining",
      hint: 'inspect the evidence at each stage',
      caption: "Automate candidate generation without automating bad releases.",
      controlLabel: 'Review stage',
      formula: 'Validate → Train → Evaluate → Promote',
      steps: [
        { name: "Validate", detail: "Fail fast on invalid schemas or incomplete data." },
        { name: "Train", detail: "Produce a versioned candidate keyed to immutable inputs." },
        { name: "Evaluate", detail: "Compare against the baseline on the agreed holdout and slices." },
        { name: "Promote", detail: "Promote only after approval of the evidence and rollback path." }
      ]
    }),
    'google-86-monitoring': makePipeline({
      title: "Monitor and Protect AI Solutions",
      hint: 'inspect the evidence at each stage',
      caption: "Diagnose production changes before retraining or rolling back.",
      controlLabel: 'Review stage',
      formula: 'Detect → Compare → Label → Respond',
      steps: [
        { name: "Detect", detail: "Check volumes, versions, latency, and error budgets." },
        { name: "Compare", detail: "Compare same-window training and serving transforms before diagnosing drift." },
        { name: "Label", detail: "Use recent labels and slice metrics to evaluate outcome changes." },
        { name: "Respond", detail: "Isolate unsafe behavior, roll back bad versions, and validate before retraining." }
      ]
    }),
    'google-87-release': makePipeline({
      title: "Capstone: Release a Monitored ML Model",
      hint: 'inspect the evidence at each stage',
      caption: "Build the evidence packet that makes a promotion reversible.",
      controlLabel: 'Review stage',
      formula: 'Record → Validate → Canary → Decide',
      steps: [
        { name: "Record", detail: "Record a baseline, candidate, data version, and owner." },
        { name: "Validate", detail: "Review both quality and access evidence before serving." },
        { name: "Canary", detail: "Test realistic traffic and rehearse rollback to a known good version." },
        { name: "Decide", detail: "Promote, hold, or roll back on recorded signals." }
      ]
    })
  });
})();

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
