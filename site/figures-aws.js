/* Interactive labs for the AWS certification curriculum. */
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

  function scenarios(title, label, rows) {
    return function (host) {
      var state = { scenario: '0', _render: render };
      var result = el('strong');
      var reasoning = el('p');
      var output = el('div', { class: 'lf-out', role: 'status', 'aria-atomic': 'true' }, [result, reasoning]);
      var control = LF.select(state, 'scenario', label, rows.map(function (row, index) {
        return [row[0], String(index)];
      }));

      function render() {
        var row = rows[Number(state.scenario)];
        result.textContent = row[1];
        reasoning.textContent = row[2];
      }

      host.appendChild(el('div', { class: 'lf' }, [
        el('div', { class: 'lf-head' }, [el('span', { class: 'lf-label' }, [title])]),
        el('div', { class: 'lf-body' }, [el('div', { class: 'lf-controls' }, [control]), output]),
        el('div', { class: 'lf-cap' }, ['Predict the outcome, then change the synthetic scenario.'])
      ]));
      state._render();
    };
  }

  LF.register({
    'aws-00-exam-guides-and-versions': scenarios("Guide edition gate", "Booking record", [
      ["Current code, listed language","Edition and language match","Still confirm the price and delivery terms before booking."],
      ["Previous code, listed language","Wrong guide edition","Match the exam code, not just the credential title."],
      ["Matching code, beta delivery","Confirm beta booking details","A match does not turn a beta into standard delivery."]
    ]),
    'aws-01-aws-service-glossary': scenarios("Service role match", "Required evidence or operation", [
      ["Keep snapshots as objects","Amazon S3","The object is the unit of storage."],
      ["Collect application latency","Amazon CloudWatch","A metric describes how the workload behaves."],
      ["Record account API activity","AWS CloudTrail","An activity event answers a different question from a metric."]
    ]),
    'aws-02-accounts-and-regions': scenarios("Placement gate", "Account / Region / zone", [
      ["lab / east / east-b","Approved fixture location","All three boundaries match the lab inventory."],
      ["lab / west / west-a","Unapproved Region","West is listed for the other account, not for lab."],
      ["lab / east / west-a","Unapproved zone","An approved Region does not approve zones outside it."]
    ]),
    'aws-03-iam-and-temporary-credentials': scenarios("Session and policy decisions", "Request state", [
      ["Fresh session, exact allow","Allowed","The request matches both the action and the resource."],
      ["Fresh session, allow plus deny","Explicit deny","The deny applies even though an allow also matches."],
      ["Session at expiry, exact allow","Expired session","The request does not reach authorization in this model."]
    ]),
    'aws-04-cost-guardrails': scenarios("Estimated cost vs. run ceiling", "Planned work (2 cents per attempt)", [
      ["15 attempts, 10 cents spent","Approve: 40 of 50 cents","15 × 2 + 10 = 40. The estimate is under the ceiling."],
      ["20 attempts, 10 cents spent","Approve: 50 of 50 cents","This policy includes the exact ceiling, leaving no margin."],
      ["25 attempts, 10 cents spent","Reject: 60 of 50 cents","No billing notification is needed for this local decision."]
    ]),
    'aws-05-teardown-and-evidence': scenarios("Closeout reconciliation", "Observation for the owned job", [
      ["Job verified absent","Job closed","Evidence records absence at the expected scope."],
      ["Job deletion requested","Job still open","Collect a later observation instead of assuming completion."],
      ["Job has no observation","Missing evidence","The owned job cannot be closed on an empty record."]
    ]),
    'aws-06-bedrock-fundamentals': scenarios("Task and interface compatibility", "Task and fixture capability", [
      ["Portable chat, messages and Converse","Converse","The model supports both the task and the common messages interface."],
      ["Vectorize, embeddings and InvokeModel","InvokeModel","Use an embedding-capable model with its supported interface."],
      ["Vectorize, messages only","Review model capabilities","A chat interface cannot compensate for missing embeddings."]
    ]),
    'aws-07-model-selection': scenarios("Model eligibility and ranking", "Quality floor / p95 ceiling", [
      ["85 quality / 80 ms","Select steady","Tiny does not satisfy the quality floor."],
      ["70 quality / 80 ms","Select tiny","Both qualify, so the lower cost wins."],
      ["85 quality / 50 ms","No eligible model","Tiny fails quality; steady fails latency."]
    ]),
    'aws-08-offline-simulator-harness': scenarios("Deterministic fixture replay", "Recorded outcome", [
      ["Success","Retry eligible: no","The result is already successful."],
      ["Throttling","Retry eligible: yes","Eligibility is not an instruction to retry or a deadline extension."],
      ["Denial","Retry eligible: no","Replaying the unchanged request is not remediation."]
    ]),
    'aws-09-shared-responsibility': scenarios("Control ownership by layer", "Workload and control", [
      ["EC2 / guest OS patching","Customer","The customer operates the guest OS for this workload."],
      ["Lambda / guest OS patching","Not exposed to customer","Customers still own their code and dependency choices."],
      ["Lambda / data classification","Customer","The managed service does not choose which customer data is appropriate."]
    ]),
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
