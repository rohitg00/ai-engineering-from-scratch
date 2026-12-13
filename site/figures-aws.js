/* Interactive scenario selectors for the AWS shared certification core. */
(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;
  var el = LF.el;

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
    ])
  });
})();

/* Interactive decision models for the AWS MLA-C02 lessons. */
(function () {
  'use strict';
  var LF = window.LF;
  if (!LF) return;

  var config = {
    'aws-mla-55-batch-and-stream-ingestion': [{title: "Choose a Batch or Streaming Ingestion Path", label: "Buffer seconds", unit: "seconds to availability", min: 0, start: 15, max: 30, limit: 30}, function (x) { return x + 12; }],
    'aws-mla-56-data-layout-and-vector-stores': [{title: "Lay Out a Data Lake and Choose a Vector Store", label: "Partitions matched", unit: "MB scanned", min: 1, start: 6, max: 24, limit: 32}, function (x) { return x * 4; }],
    'aws-mla-57-feature-transforms-and-parity': [{title: "Keep Feature Transforms Consistent from Training to Serving", label: "Serving fallback", unit: "units of feature skew", min: 0, start: 10, max: 24, limit: 1}, function (x) { return ((x - 12) ** 2) ** 0.5; }],
    'aws-mla-58-prepare-documents-and-embeddings': [{title: "Prepare Documents for Retrieval and Embedding", label: "Overlap tokens per transition", unit: "duplicated tokens", min: 0, start: 12, max: 48, limit: 160}, function (x) { return 8 * x; }],
    'aws-mla-59-foundation-model-training-data': [{title: "Prepare Data for Adaptation, Pretraining, and Distillation", label: "Defect rate in whole percent", unit: "expected defective records", min: 0, start: 4, max: 15, limit: 20}, function (x) { return 4 * x; }],
    'aws-mla-60-data-quality-leakage-and-bias': [{title: "Gate Training Data for Quality, Leakage, and Bias", label: "Slice missing rate in whole percent", unit: "percentage-point gap", min: 0, start: 6, max: 20, limit: 4}, function (x) { return ((x - 3) ** 2) ** 0.5; }],
    'aws-mla-61-choose-modeling-approaches': [{title: "Choose a Traditional Model, Foundation Model, or Retrieval", label: "Model execution milliseconds", unit: "milliseconds total", min: 10, start: 50, max: 120, limit: 100}, function (x) { return 35 + x; }],
    'aws-mla-62-training-and-hyperparameter-tuning': [{title: "Train and Tune a Model with Measurable Objectives", label: "Number of trials", unit: "minutes until study completes", min: 1, start: 10, max: 24, limit: 12}, function (x) { return 3 * ((x + 3) - (x + 3) % 4) / 4; }],
    'aws-mla-63-prompting-and-model-customization': [{title: "Select Prompting or Foundation Model Customization", label: "Demonstration count", unit: "input tokens", min: 0, start: 3, max: 10, limit: 1200}, function (x) { return 600 + 140 * x; }],
    'aws-mla-64-retrieval-and-embedding-optimization': [{title: "Optimize Retrieval Without Hiding Its Failure Modes", label: "Candidate count", unit: "milliseconds for retrieval and reranking", min: 1, start: 8, max: 30, limit: 70}, function (x) { return 30 + 2 * x; }],
    'aws-mla-65-model-evaluation-and-registry': [{title: "Evaluate a Model and Record Its Release Evidence", label: "Missed defects", unit: "review-weighted cost units", min: 0, start: 4, max: 16, limit: 38}, function (x) { return 8 + 5 * x; }],
    'aws-mla-66-human-and-rag-evaluation': [{title: "Evaluate Foundation Models and Retrieval with Separate Evidence", label: "Unsupported answers in 40 cases", unit: "percent unsupported", min: 0, start: 3, max: 40, limit: 10}, function (x) { return 2.5 * x; }],
    'aws-mla-67-inference-modes-and-rollouts': [{title: "Select a SageMaker AI Inference Mode and Safe Rollout", label: "Traffic shifted in whole percent", unit: "caller-visible canary requests", min: 0, start: 5, max: 30, limit: 700}, function (x) { return 100 * x; }],
    'aws-mla-68-foundation-model-hosting-and-capacity': [{title: "Choose Foundation Model Hosting and Capacity", label: "Active requests", unit: "GB estimated GPU memory", min: 0, start: 8, max: 24, limit: 16}, function (x) { return 8 + 0.75 * x; }],
    'aws-mla-69-knowledge-base-indexing-and-refresh': [{title: "Configure and Refresh a Bedrock Knowledge Base", label: "Changed document batches", unit: "minutes until refresh completes", min: 0, start: 6, max: 30, limit: 20}, function (x) { return 6 + x; }],
    'aws-mla-70-agent-deployment-and-state': [{title: "Deploy an Agent with Boundaries Around State and Tools", label: "Retry wait seconds", unit: "seconds before a retry", min: 0, start: 5, max: 25, limit: 15}, function (x) { return 7 + x; }],
    'aws-mla-71-sagemaker-pipelines-and-orchestration': [{title: "Orchestrate Reproducible ML Work with SageMaker Pipelines", label: "Training minutes", unit: "minutes on the critical path", min: 1, start: 7, max: 20, limit: 15}, function (x) { return ((4 + x + 6 + (((4 + x - 6) ** 2) ** 0.5)) / 2) + 2; }],
    'aws-mla-72-release-gates-for-ml-and-ai': [{title: "Release Models, Prompts, Agents, and Retrieval Changes Safely", label: "Evaluation shards", unit: "minutes for release checks", min: 1, start: 3, max: 15, limit: 17}, function (x) { return 5 + 2 * x; }],
    'aws-mla-73-drift-alerts-and-response': [{title: "Detect Data and Model Drift and Respond with Evidence", label: "Recent flagged rate in whole percent", unit: "percentage-point change", min: 0, start: 10, max: 30, limit: 5}, function (x) { return ((x - 8) ** 2) ** 0.5; }],
    'aws-mla-74-agent-and-foundation-model-observability': [{title: "Trace Foundation Model and Agent Failures", label: "Tool milliseconds", unit: "milliseconds to complete", min: 0, start: 800, max: 5000, limit: 4500}, function (x) { return 3000 + x; }],
    'aws-mla-75-endpoint-scaling-and-training-cost': [{title: "Manage Endpoint Capacity, Scaling, and Training Costs", label: "Active instance-hours", unit: "fixture cost units", min: 0, start: 5, max: 25, limit: 22}, function (x) { return 4 + 1.8 * x; }],
    'aws-mla-76-agent-token-and-vector-cost': [{title: "Control Token, Agent, and Vector Workload Costs", label: "Additional agent model turns", unit: "fixture cost units per task", min: 0, start: 3, max: 18, limit: 22}, function (x) { return 4 + 3 * x; }],
    'aws-mla-77-workload-identity-and-networking': [{title: "Secure Workload Identity, Secrets, and Network Paths", label: "Granted actions (including required two)", unit: "extra granted actions", min: 2, start: 3, max: 16, limit: 0}, function (x) { return x - 2; }],
    'aws-mla-78-guardrails-scans-and-audit-evidence': [{title: "Apply Guardrails and Collect Security Release Evidence", label: "Unresolved blocking findings", unit: "release blockers", min: 0, start: 1, max: 12, limit: 0}, function (x) { return x; }],
    'aws-mla-79-operate-an-existing-ml-workflow': [{title: "Capstone: Release and Operate an Existing ML and AI Workflow", label: "Open required gates", unit: "pending release gates", min: 0, start: 2, max: 8, limit: 0}, function (x) { return x; }]
  };

  function factory(spec, measure) {
    return function (host) {
      var el = LF.el;
      var state = {x: spec.start, _render: render};
      var value = el('strong', {}, []);
      var outcome = el('p', {role: 'status', 'aria-live': 'polite'}, [value]);
      var control = LF.slider(state, 'x', spec.label, spec.min, spec.max, 1);
      host.appendChild(el('div', {class: 'lf'}, [
        el('div', {class: 'lf-head'}, [el('span', {class: 'lf-label'}, [spec.title])]),
        el('div', {class: 'lf-body'}, [
          el('div', {class: 'lf-ctrls'}, [control]),
          el('div', {class: 'lf-out'}, [outcome])
        ]),
        el('div', {class: 'lf-cap'}, ['Exercise limit: ' + spec.limit + ' ' + spec.unit])
      ]));
      render();

      function render() {
        var measured = measure(state.x);
        value.textContent = Number(measured.toFixed(2)) + ' ' + spec.unit +
          (measured <= spec.limit ? ' (within limit)' : ' (review required)');
      }
    };
  }

  var figures = {};
  Object.keys(config).forEach(function (id) {
    figures[id] = factory(config[id][0], config[id][1]);
  });
  LF.register(figures);
}());
