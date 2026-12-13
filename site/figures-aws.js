/* Interactive scenario selectors for the AWS certification curriculum. */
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
    'aws-200-cloudops-operator-workflow': scenarios("Route operator evidence", "Signal, mutation and alarm state", [
      ["No customer signal, no recorded change","baseline","Fixture 1: compare the changed inputs with the decision table below."],
      ["Queue age rises after a deployment","correlate","Fixture 2: compare the changed inputs with the decision table below."],
      ["Error alarm with no observed change","triage","Fixture 3: compare the changed inputs with the decision table below."],
      ["An isolated slow request","observe","Fixture 4: compare the changed inputs with the decision table below."],
      ["Only a change and an alarm of unknown scope","baseline","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-201-cloudwatch-metrics-logs-and-alarms': scenarios("Alarm window", "Recent samples", [
      ["Two slow intervals","alarm","Fixture 1: compare the changed inputs with the decision table below."],
      ["One slow interval","ok","Fixture 2: compare the changed inputs with the decision table below."],
      ["Missing sparse metric","ok","Fixture 3: compare the changed inputs with the decision table below."],
      ["Missing expected heartbeat","alarm","Fixture 4: compare the changed inputs with the decision table below."],
      ["Exactly on the threshold","alarm","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-202-incident-remediation-and-performance': scenarios("Identify the limiting layer", "Backlog and saturation", [
      ["Queue age still within objective","observe","Fixture 1: compare the changed inputs with the decision table below."],
      ["High volume saturation","storage","Fixture 2: compare the changed inputs with the decision table below."],
      ["High CPU saturation","compute","Fixture 3: compare the changed inputs with the decision table below."],
      ["High connection saturation","database","Fixture 4: compare the changed inputs with the decision table below."],
      ["Competing saturation signals","investigate","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-203-elasticity-and-high-availability': scenarios("Decide whether capacity is usable", "Healthy targets and work per target", [
      ["Balanced fleet at target","hold","Fixture 1: compare the changed inputs with the decision table below."],
      ["Backlog above utilization target","scale out","Fixture 2: compare the changed inputs with the decision table below."],
      ["All healthy targets in one zone","restore zone diversity","Fixture 3: compare the changed inputs with the decision table below."],
      ["No ready targets","restore service","Fixture 4: compare the changed inputs with the decision table below."],
      ["Uneven but healthy across zones","hold","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-204-backup-restore-and-disaster-recovery': scenarios("Evaluate a recovery drill", "Recovery point and elapsed time", [
      ["Exactly meets both objectives","objectives met","Fixture 1: compare the changed inputs with the decision table below."],
      ["Too much data loss","RPO","Fixture 2: compare the changed inputs with the decision table below."],
      ["Restore takes too long","RTO","Fixture 3: compare the changed inputs with the decision table below."],
      ["Both bounds missed","RPO + RTO","Fixture 4: compare the changed inputs with the decision table below."],
      ["Sample application read fails","invalid restore","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-205-cloudformation-and-safe-provisioning': scenarios("Gate a stack update", "Drift, replacement, and recovery evidence", [
      ["Manual security group hotfix","reconcile drift","Fixture 1: compare the changed inputs with the decision table below."],
      ["Stateful replacement, no drill","require recovery proof","Fixture 2: compare the changed inputs with the decision table below."],
      ["Stateful replacement with a proven restore","review for execution","Fixture 3: compare the changed inputs with the decision table below."],
      ["Stateless replacement","review for execution","Fixture 4: compare the changed inputs with the decision table below."],
      ["In-place stateful change","review for execution","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-206-systems-manager-and-staged-rollouts': scenarios("Gate rollout progression", "Canary verdict, errors, and overlap", [
      ["Healthy canary and no errors","advance batch","Fixture 1: compare the changed inputs with the decision table below."],
      ["Succeeded on host but canary unhealthy","stop rollout","Fixture 2: compare the changed inputs with the decision table below."],
      ["Error limit reached","stop rollout","Fixture 3: compare the changed inputs with the decision table below."],
      ["Still within the local gate","advance batch","Fixture 4: compare the changed inputs with the decision table below."],
      ["Duplicate rollout already active","deduplicate","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-207-identity-and-compliance-evidence': scenarios("Choose the evidence source", "Question the responder must answer", [
      ["Principal and API activity","CloudTrail","Fixture 1: compare the changed inputs with the decision table below."],
      ["Recorded configuration versus rule","Config","Fixture 2: compare the changed inputs with the decision table below."],
      ["Access outside trust boundary","IAM Access Analyzer","Fixture 3: compare the changed inputs with the decision table below."],
      ["Threat finding","GuardDuty","Fixture 4: compare the changed inputs with the decision table below."],
      ["Vague safety question","clarify the question","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-208-data-protection-and-key-operations': scenarios("Separate the authorization gates", "Resource, caller, and key permissions", [
      ["Resource policy blocks the restore role","check resource authorization","Fixture 1: compare the changed inputs with the decision table below."],
      ["Customer managed key disabled","check key state","Fixture 2: compare the changed inputs with the decision table below."],
      ["Caller IAM lacks decrypt","check cross-account key authorization","Fixture 3: compare the changed inputs with the decision table below."],
      ["Owning key policy lacks access","check cross-account key authorization","Fixture 4: compare the changed inputs with the decision table below."],
      ["Both sides authorize the synthetic operation","authorization ready","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-209-vpc-connectivity-and-troubleshooting': scenarios("Trace a private TCP dependency", "Route, security group, ACL, and listener", [
      ["Wrong subnet association","route","Fixture 1: compare the changed inputs with the decision table below."],
      ["Target port not allowed","security group","Fixture 2: compare the changed inputs with the decision table below."],
      ["Forward packet denied","forward ACL","Fixture 3: compare the changed inputs with the decision table below."],
      ["Ephemeral ports missing","return ACL","Fixture 4: compare the changed inputs with the decision table below."],
      ["No process accepts the port","listener","Fixture 5: compare the changed inputs with the decision table below."],
      ["Configuration and listener appear ready","test the application","Fixture 6: compare the changed inputs with the decision table below."]
    ]),
    'aws-210-dns-and-content-delivery': scenarios("Trace stale responses", "Authoritative DNS, resolver, edge, and origin", [
      ["Authoritative record has wrong target","inspect authoritative DNS","Fixture 1: compare the changed inputs with the decision table below."],
      ["Resolver still caches old endpoint","inspect resolver cache","Fixture 2: compare the changed inputs with the decision table below."],
      ["Only cached edge content is stale","inspect edge cache","Fixture 3: compare the changed inputs with the decision table below."],
      ["Origin still serves the old version","inspect origin response","Fixture 4: compare the changed inputs with the decision table below."],
      ["Upstream layers agree","verify client response","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-219-cloudops-incident-capstone': scenarios("Gate production handoff", "Evidence gates", [
      ["Incident lacks a validated timeline","collect incident evidence","Fixture 1: compare the changed inputs with the decision table below."],
      ["Stateful rollback has no restore proof","validate recovery or rollback","Fixture 2: compare the changed inputs with the decision table below."],
      ["Rollback ran but queue is still behind","continue workload verification","Fixture 3: compare the changed inputs with the decision table below."],
      ["Responder observed only a local probe","seek independent verification","Fixture 4: compare the changed inputs with the decision table below."],
      ["Customer probe and second observer agree","close with evidence","Fixture 5: compare the changed inputs with the decision table below."]
    ])
  });
})();
