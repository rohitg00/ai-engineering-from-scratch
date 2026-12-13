(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;
  var el = LF.el;

  function decisionLab(title, fields, decide) {
    return function (host) {
      var state = {};
      var result = el('p', { role: 'status' });
      state._render = function () {
        result.textContent = decide.apply(null, fields.map(function (field) {
          return state[field[0]];
        }));
      };
      var controls = fields.map(function (field) {
        var key = field[0];
        state[key] = field[4];
        if (field[2] === 0 && field[3] === 1) {
          state[key] = String(state[key]);
          return LF.select(state, key, field[1], [['No', '0'], ['Yes', '1']]);
        }
        return LF.slider(state, key, field[1], field[2], field[3], 1);
      });
      host.appendChild(el('div', { class: 'lf' }, [
        el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [title])]),
        el('div', { class: 'lf-body' }, [
          el('div', { class: 'lf-controls' }, controls),
          el('div', { class: 'lf-out' }, [el('strong', {}, ['Recommendation']), result])
        ])
      ]));
      state._render();
    };
  }

  LF.register({
    'aws-80-aib-exam-and-decision-brief': decisionLab('Experiment review', [
      ['baseline', 'Comparable baseline cases', 0, 100, 30],
      ['owners', 'Named policy and workflow owners', 0, 2, 2]
    ], function (baseline, owners) {
      return baseline >= 30 && owners === 2 ? 'Ready for experiment review' : 'Collect missing evidence';
    }),
    'aws-81-ai-literacy-and-solution-fit': decisionLab('Solution fit', [
      ['ambiguous', 'Cases needing interpretation (%)', 0, 100, 20],
      ['writes', 'Can commit a purchase?', 0, 1, 0]
    ], function (ambiguous, writes) {
      if (ambiguous === 0) return 'Enforce fixed rules';
      return writes === '1' ? 'Hold autonomous writes' : 'Evaluate a read-only assistant';
    }),
    'aws-82-genai-adaptation-and-evaluation': decisionLab('Context and evidence gate', [
      ['context', 'Context budget (hundreds of tokens)', 1, 100, 25],
      ['required', 'Evidence and reserved output (hundreds of tokens)', 1, 100, 20],
      ['fresh', 'Current authorized source found?', 0, 1, 1]
    ], function (context, required, fresh) {
      if (fresh === '0') return 'Abstain: no current authorized source';
      if (required > context) return 'Retrieve narrower evidence or abstain';
      return 'Draft with citations for review';
    }),
    'aws-83-ai-portfolio-and-sourcing': decisionLab('Portfolio shortlist', [
      ['impact', 'Expected impact score', 0, 5, 4],
      ['feasibility', 'Delivery feasibility score', 0, 5, 3],
      ['gates', 'Mandatory constraints met?', 0, 1, 1]
    ], function (impact, feasibility, gates) {
      if (gates === '0') return 'Hold: mandatory constraint unsatisfied';
      if (impact < 3) return 'Prefer a simpler alternative';
      if (feasibility < 3) return 'Test the delivery assumption';
      return 'Shortlist for controlled pilot';
    }),
    'aws-84-ai-business-value-and-roi': decisionLab('Value gate', [
      ['benefits', 'Realizable benefit (USD hundreds)', 0, 120, 70],
      ['costs', 'Total cost (USD hundreds)', 1, 120, 50],
      ['quality', 'Quality guardrail met?', 0, 1, 1]
    ], function (benefits, costs, quality) {
      var roi = Math.round((benefits - costs) / costs * 1000) / 10;
      if (quality === '0') return 'Pause: guardrail breached (modeled ROI: ' + roi + '%)';
      if (benefits === costs) return 'Break even: verify assumptions (0% ROI)';
      if (benefits < costs) return 'Redesign or stop (' + roi + '% ROI)';
      return 'Review for expansion (' + roi + '% ROI)';
    }),
    'aws-85-responsible-ai-and-human-oversight': decisionLab('Review routing', [
      ['impact', 'High-impact decision?', 0, 1, 1],
      ['unsupported', 'Unsupported recommendation?', 0, 1, 0],
      ['reviewers', 'Reviewers available', 0, 4, 1]
    ], function (impact, unsupported, reviewers) {
      if (impact === '1' || unsupported === '1') {
        return reviewers > 0 ? 'Human review before action' : 'Use manual fallback';
      }
      return 'Allow draft for low-impact queue';
    }),
    'aws-86-ai-governance-and-risk': decisionLab('Risk intake approval', [
      ['legal', 'Legal and data approval present?', 0, 1, 1],
      ['impact', 'Impact tier (1 low, 3 high)', 1, 3, 3],
      ['signoff', 'Risk authority signed off?', 0, 1, 1]
    ], function (legal, impact, signoff) {
      if (legal === '0') return 'Block: resolve legal and data questions';
      if (impact === 3 && signoff === '0') return 'Hold for risk authority';
      return 'Eligible for monitored pilot review';
    }),
    'aws-87-ai-readiness-and-data-foundations': decisionLab('Data readiness', [
      ['coverage', 'Records conforming to agreed label (%)', 0, 100, 92],
      ['owner', 'Accountable source owner?', 0, 1, 1],
      ['approved', 'Use and access approved?', 0, 1, 1]
    ], function (coverage, owner, approved) {
      if (owner === '0' || approved === '0') return 'Hold: no accountable authorized source';
      if (coverage < 90) return 'Repair label coverage before prediction';
      return 'Ready for bounded data validation';
    }),
    'aws-88-ai-adoption-and-scaling': decisionLab('Next rollout wave', [
      ['trained', 'Eligible cohort trained (%)', 0, 100, 86],
      ['available', 'Manual fallback rehearsed?', 0, 1, 1],
      ['stable', 'Pilot guardrails sustained?', 0, 1, 1]
    ], function (trained, available, stable) {
      if (stable === '0') return 'Hold: investigate pilot guardrails';
      if (available === '0') return 'Hold: rehearse fallback';
      if (trained < 80) return 'Train the next cohort before expansion';
      return 'Approve one monitored rollout wave';
    }),
    'aws-89-ai-strategy-capstone': decisionLab('Steering decision', [
      ['approved', 'Policy and risk clearance?', 0, 1, 1],
      ['baseline', 'Comparable baseline confirmed?', 0, 1, 1],
      ['fallback', 'Human review and fallback rehearsed?', 0, 1, 1],
      ['margin', 'Conservative net benefit (USD hundreds)', -20, 20, 3]
    ], function (approved, baseline, fallback, margin) {
      if (approved === '0' || fallback === '0') return 'Hold: resolve governance and continuity';
      if (baseline === '0') return 'Hold: establish a comparable baseline';
      if (margin <= 0) return 'Redesign or stop: no conservative net benefit';
      return 'Fund one bounded and monitored pilot';
    })
  });
})();
