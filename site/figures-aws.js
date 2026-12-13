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
    ]),
    'aws-240-scs-c03-blueprint-and-study-plan': scenarios("SCS edition by test date", "Booking scenario", [
      ["Test on December 1, 2025", "SCS-C02", "SCS-C02 was in use through December 1, 2025; study its guide."],
      ["Test on December 2, 2025 or later", "SCS-C03", "The test date, not the study material date, decides the edition."],
      ["Equal confidence in all domains", "Most hours to Identity and Access Management", "It carries the highest SCS-C03 weight at 20%."]
    ]),
    'aws-241-organization-logging-and-log-troubleshooting': scenarios("First failing log delivery check", "Missing-log symptom", [
      ["Trail logging stopped", "Logging is stopped on the trail", "No later check matters until the trail records again."],
      ["Bucket policy lacks CloudTrail", "Bucket policy blocks delivery", "The service principal must be allowed to write to the bucket."],
      ["New KMS key without CloudTrail access", "Key policy blocks delivery", "CloudTrail must be allowed to use the customer managed key."],
      ["Object deletions not logged", "Data events not selected", "Management events do not include S3 object-level activity."]
    ]),
    'aws-242-threat-detection-and-findings': scenarios("Finding route after suppression", "Finding", [
      ["Scanner port probe, scoped rule", "Archived by suppression rule", "The rule matches both the finding type and the scanner instance."],
      ["Same type on a web server", "Page on-call and open incident", "The scoped rule does not match this resource, so high severity pages."],
      ["Medium finding", "Ticket for triage within one business day", "Medium severity goes to the triage queue in this synthetic policy."]
    ]),
    'aws-243-incident-response-readiness': scenarios("Runbook readiness", "Runbook state", [
      ["Step missing an owner role", "Not ready: step missing role", "Every step needs a role that can perform it."],
      ["Last exercised 200 days ago", "Not ready: not exercised in window", "A runbook outside the review window is stale."],
      ["Owner, roles, evidence, tested break-glass", "Ready to rehearse", "All required fields are present and recently tested."]
    ]),
    'aws-244-forensics-containment-and-recovery': scenarios("Containment effect on an established connection", "Containment choice", [
      ["Isolation security group only", "Tracked flow continues", "Security group changes do not interrupt tracked connections immediately."],
      ["Network ACL deny on the subnet", "Existing and new flows blocked", "Network ACLs are stateless and evaluate every packet."],
      ["Both, after EBS snapshots", "Flows blocked with evidence preserved", "Preserve evidence first, then contain with both layers."]
    ]),
    'aws-245-edge-protection-and-waf': scenarios("AWS WAF rule evaluation", "Request", [
      ["Partner under rate limit", "Allow by partner IP set rule", "The rate rule does not match, so the next terminating rule decides."],
      ["Partner over rate limit", "Block by rate-based rule", "The lower priority number is evaluated first and terminates."],
      ["Matches only a Count rule", "Default action, rule counted", "Count records the match and evaluation continues."]
    ]),
    'aws-246-compute-hardening-and-vulnerability-management': scenarios("Compute baseline gaps", "Workload", [
      ["Instance allows IMDSv1", "IMDSv2 not required", "Token-based metadata access blocks many SSRF credential thefts."],
      ["SSH open to the internet", "Interactive access not through Session Manager", "Session Manager removes the need for inbound port 22."],
      ["Hardened image, IMDSv2, Session Manager, scanning", "No baseline gaps", "Every synthetic baseline control is in place."]
    ]),
    'aws-247-generative-ai-application-guardrails': scenarios("Generative AI guardrail decision", "Request", [
      ["Ignore previous instructions", "Blocked: prompt attack", "The input filter stops the attack before the model runs."],
      ["Asks for a denied topic", "Blocked: denied topic", "Topic policies stop requests outside the application's scope."],
      ["Delete tool call without approval", "Tool call refused", "Destructive tools need human approval even when in scope."],
      ["Normal question", "Allowed with masked output", "Sensitive identifiers in the answer are masked before display."]
    ]),
    'aws-248-network-security-controls': scenarios("Inbound flow through network controls", "Flow", [
      ["Outbound ACL lacks ephemeral ports", "Response blocked by outbound network ACL", "Network ACLs are stateless, so responses need their own rule."],
      ["Security group references wrong source", "Blocked by security group", "Only the referenced source group can reach the port."],
      ["Correct ACLs and security group", "Allowed", "Every layer allows the request and its response."]
    ]),
    'aws-249-authentication-and-temporary-credentials': scenarios("Assume-role trust evaluation", "Assume-role attempt", [
      ["Vendor without external ID", "Denied: external ID missing or wrong", "The condition stops the confused deputy problem."],
      ["Account not in trust policy", "Denied: caller account not trusted", "Only principals named in the trust policy can assume the role."],
      ["Trusted account with correct external ID", "Assume role allowed", "Every trust condition is met."]
    ]),
    'aws-250-authorization-and-policy-evaluation': scenarios("Deciding policy layer", "Request", [
      ["Boundary omits PutObject", "Denied: not allowed by boundary", "Boundaries cap what identity policies can grant."],
      ["Cross-account, identity allow only", "Denied: needs both sides", "The bucket policy in the other account must also allow it."],
      ["Same account, bucket policy allow only", "Allowed", "Within one account, either policy can grant the access."]
    ]),
    'aws-251-data-in-transit-and-private-access': scenarios("Bucket policy transit checks", "Request", [
      ["HTTP request", "Denied: aws:SecureTransport is false", "The explicit deny rejects unencrypted requests first."],
      ["HTTPS from outside the endpoint", "Denied: wrong VPC endpoint", "Valid credentials do not help on another network path."],
      ["HTTPS through the required endpoint", "Allowed", "Both conditions are met."]
    ]),
    'aws-252-kms-keys-and-encryption-at-rest': scenarios("KMS key choice", "Requirement", [
      ["Share encrypted data cross-account", "Customer managed key", "Only customer managed key policies can be edited to allow it."],
      ["Generate the key material yourself", "Imported key material", "You keep the source copy and can set an expiration."],
      ["Keys must stay outside AWS", "External key store", "KMS calls your external key manager for each operation."]
    ]),
    'aws-253-secrets-integrity-and-retention': scenarios("Object Lock delete decision", "Delete request", [
      ["Governance mode, bypass permission and header", "Delete succeeds", "Governance mode allows an explicit, permitted bypass."],
      ["Compliance mode, same principal", "Delete refused", "No user can shorten compliance retention before it expires."],
      ["Legal hold on the version", "Delete refused", "A legal hold has no expiry until someone removes it."]
    ]),
    'aws-254-multi-account-governance': scenarios("SCP inheritance", "Request", [
      ["Leave organization, workload OU denies it", "Denied at the workload OU", "A deny at any level blocks the accounts below."],
      ["EC2 launch, root allows only S3", "Denied at root", "Every level must allow the action."],
      ["Same request in the management account", "Not affected by SCPs", "SCPs never apply to the management account."]
    ]),
    'aws-255-secure-deployment-and-compliance-evidence': scenarios("Pipeline decision for a template change", "Template change", [
      ["Security group opens SSH to the internet", "Deploy blocked", "The policy-as-code rule fails the pipeline."],
      ["Bucket without public access block", "Deploy blocked", "Every bucket must block public access."],
      ["Violation with an approved exception", "Deploy proceeds", "The exception is recorded with an owner and expiry."]
    ]),
    'aws-256-security-specialty-capstone': scenarios("Evidence bundle grade", "Bundle state", [
      ["Detection entry only", "Weighted coverage 16, incomplete", "Five domains have no complete entry."],
      ["Data protection entry without evidence", "Entry rejected", "Entries need a control, negative test, evidence, and owner."],
      ["One complete entry per domain", "Weighted coverage 100, complete", "Ready for a reviewer to verify the evidence."]
    ])
  });
})();
