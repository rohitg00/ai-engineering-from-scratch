/* Interactive scenario selectors for AWS certification lessons. */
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
    ]),
    'aws-220-dop-orientation-and-glossary': scenarios("DOP-C02 Orientation and Service Glossary", "Scenario", [
      ["matching code and fee", "ready to plan", "code: \"DOP-C02\"; guide: \"DOP-C02\"; language available: true; price: 300; budget: 300"],
      ["different guide", "switch guide", "code: \"DOP-C02\"; guide: \"DOP-C01\"; language available: true; price: 300; budget: 300"],
      ["delivery unavailable", "check delivery language", "code: \"DOP-C02\"; guide: \"DOP-C02\"; language available: false; price: 300; budget: 300"]
    ]),
    'aws-221-delivery-pipelines': scenarios("Delivery Pipelines Across Accounts", "Scenario", [
      ["approved immutable artifact", "promote", "source digest: \"sha:a\"; tested digest: \"sha:a\"; role assumed: true; bucket read: true; key use: true; approved: true"],
      ["rebuild changed digest", "unverified artifact", "source digest: \"sha:b\"; tested digest: \"sha:a\"; role assumed: true; bucket read: true; key use: true; approved: true"],
      ["key authorization missing", "access blocked", "source digest: \"sha:a\"; tested digest: \"sha:a\"; role assumed: true; bucket read: true; key use: false; approved: true"]
    ]),
    'aws-222-test-gates-and-artifacts': scenarios("Test Gates and Immutable Artifacts", "Scenario", [
      ["quality exactly at floor", "gate passed", "tested digest: \"a\"; candidate digest: \"a\"; unit ok: true; integration ok: true; quality: 88; minimum: 88"],
      ["no integration report", "missing evidence", "tested digest: \"a\"; candidate digest: \"a\"; unit ok: true; integration ok: null; quality: 88; minimum: 88"],
      ["candidate differs", "wrong artifact", "tested digest: \"a\"; candidate digest: \"b\"; unit ok: true; integration ok: true; quality: 88; minimum: 88"]
    ]),
    'aws-223-progressive-deployments': scenarios("Progressive Deployments and Rollback", "Scenario", [
      ["healthy cohort", "advance", "compatible: true; candidate requests: 10; errors: 0; minimum requests: 10; max error fraction: 0.1"],
      ["tiny cohort", "observe", "compatible: true; candidate requests: 9; errors: 3; minimum requests: 10; max error fraction: 0.1"],
      ["threshold breach", "roll back", "compatible: true; candidate requests: 10; errors: 1; minimum requests: 10; max error fraction: 0.1"]
    ]),
    'aws-224-infrastructure-lifecycle': scenarios("Infrastructure as Code and Drift", "Scenario", [
      ["stateless replacement", "approve review", "plan complete: true; drifted: false; replacements: [\"worker\"]; protected resources: [\"table\"]"],
      ["persistent replacement", "require recovery plan", "plan complete: true; drifted: false; replacements: [\"table\"]; protected resources: [\"table\"]"],
      ["out-of-band change", "reconcile drift", "plan complete: true; drifted: true; replacements: []; protected resources: []"]
    ]),
    'aws-225-multi-account-and-fleet-automation': scenarios("Multi-Account and Fleet Automation", "Scenario", [
      ["complete clean pilot", "next wave", "selected: 2; observed: 2; failures: 0; wave limit: 2; failure limit: 0"],
      ["no targets", "fix target set", "selected: 0; observed: 0; failures: 0; wave limit: 2; failure limit: 0"],
      ["over concurrency goal", "fix target set", "selected: 3; observed: 3; failures: 0; wave limit: 2; failure limit: 0"]
    ]),
    'aws-226-availability-and-scaling': scenarios("Availability and Scaling Under Load", "Scenario", [
      ["balanced two-zone fleet", "capacity sufficient", "workers by zone: [4, 4]; workers needed: 4; rate per worker: 10; demand: 40"],
      ["largest zone dominates", "raise surviving capacity", "workers by zone: [7, 1]; workers needed: 4; rate per worker: 10; demand: 40"],
      ["single serving zone", "add a failure domain", "workers by zone: [8, 0]; workers needed: 4; rate per worker: 10; demand: 40"]
    ]),
    'aws-227-disaster-recovery': scenarios("Disaster Recovery and Restore Drills", "Scenario", [
      ["both at limits", "objectives met", "verified: true; restore minutes: 30; data age minutes: 5; rto: 30; rpo: 5"],
      ["unverified restore", "verify restored service", "verified: false; restore minutes: 20; data age minutes: 2; rto: 30; rpo: 5"],
      ["slow restore", "missed RTO", "verified: true; restore minutes: 31; data age minutes: 2; rto: 30; rpo: 5"]
    ]),
    'aws-228-telemetry-and-log-analysis': scenarios("Telemetry Collection and Log Analysis", "Scenario", [
      ["mixed revisions", "1/2 errors", "events: [[1, \"a\", true], [2, \"b\", true], [3, \"a\", false]]; revision: \"a\"; start: 0; end: 4"],
      ["time range excludes endpoint", "0/1 errors", "events: [[1, \"a\", false], [4, \"a\", true]]; revision: \"a\"; start: 0; end: 4"],
      ["unknown revision", "no samples", "events: [[1, \"a\", false]]; revision: \"b\"; start: 0; end: 4"]
    ]),
    'aws-229-alarms-and-observability': scenarios("Actionable Alarms and Observability", "Scenario", [
      ["two breaches", "alarm", "points: [90, 10, 90]; threshold: 80; needed: 2; missing is breach: false"],
      ["missing heartbeat policy", "alarm", "points: [null, 90, 10]; threshold: 80; needed: 2; missing is breach: true"],
      ["undetermined telemetry", "insufficient evidence", "points: [null, 90, 10]; threshold: 80; needed: 2; missing is breach: false"]
    ]),
    'aws-230-event-driven-remediation': scenarios("Event Routing and Safe Remediation", "Scenario", [
      ["fresh scoped finding", "remediate", "source: \"config\"; resource: \"sandbox/a\"; event id: \"1\"; completed: []; still noncompliant: true; approved: true"],
      ["completed operation", "duplicate", "source: \"config\"; resource: \"sandbox/a\"; event id: \"1\"; completed: [\"1\"]; still noncompliant: true; approved: true"],
      ["wrong scope", "ignore", "source: \"config\"; resource: \"production/a\"; event id: \"1\"; completed: []; still noncompliant: true; approved: true"]
    ]),
    'aws-231-incident-triage': scenarios("Production Incident Triage", "Scenario", [
      ["candidate-only errors", "revert candidate", "impact: true; candidate only: true; previous healthy: true; compatible: true; dependency failed: false"],
      ["schema incompatible", "contain and investigate", "impact: true; candidate only: true; previous healthy: true; compatible: false; dependency failed: false"],
      ["shared dependency failure", "isolate dependency", "impact: true; candidate only: false; previous healthy: true; compatible: true; dependency failed: true"]
    ]),
    'aws-232-security-and-compliance-automation': scenarios("Security and Compliance Automation", "Scenario", [
      ["all controls satisfied", "approved", "in scope: true; short lived: true; encrypted: true; finding blocked: false; audit present: true"],
      ["outside permitted account", "block unapproved scope", "in scope: false; short lived: true; encrypted: true; finding blocked: false; audit present: true"],
      ["long-lived credential", "block failed control", "in scope: true; short lived: false; encrypted: true; finding blocked: false; audit present: true"]
    ]),
    'aws-233-devops-release-capstone': scenarios("Capstone: Release and Recover an Inference Service", "Scenario", [
      ["verified healthy canary", "promote", "evidence: [\"tested_artifact\", \"iac_review\", \"restore_drill\", \"telemetry\", \"incident_owner\", \"security_review\"]; samples: 100; minimum samples: 100; breach: false; reversible: true"],
      ["no restore drill", "hold for evidence", "evidence: [\"tested_artifact\", \"iac_review\", \"telemetry\", \"incident_owner\", \"security_review\"]; samples: 100; minimum samples: 100; breach: false; reversible: true"],
      ["not enough traffic", "observe canary", "evidence: [\"tested_artifact\", \"iac_review\", \"restore_drill\", \"telemetry\", \"incident_owner\", \"security_review\"]; samples: 99; minimum samples: 100; breach: false; reversible: true"]
    ])
  });
})();
