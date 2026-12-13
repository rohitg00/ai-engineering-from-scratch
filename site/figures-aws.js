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
    'aws-199-rag-data-pipeline-capstone': scenarios("Capstone: Governed RAG Data Pipeline", "Fixture", [
      ["Complete RAG corpus","[\"publish\",\"ready\",3,2]","The internal chunk is staged but absent in the public view."],
      ["Missing staff runbook","[\"hold\",\"incomplete delivery\",0,0]","No partial manifest becomes visible."],
      ["Unclassified RAG document","[\"hold\",\"invalid classification or content\",0,0]","A document cannot be admitted without an approved class."]
    ]),
    'aws-187-data-access-and-encryption': scenarios("Data Access and Encryption Boundaries", "Fixture", [
      ["Curated evaluation reader","allow","All grants needed by this path are present."],
      ["Inference logs lack KMS grant","missing key grant","A bucket grant does not supply decryption."],
      ["Raw prompt access denied","explicit deny","The allow gates do not override denial."]
    ]),
    'aws-188-audit-and-privacy': scenarios("Audit Evidence, Privacy, and Retention", "Fixture", [
      ["Approved masked training copy","allow release","Policy, masking evidence and audit agree."],
      ["Training export to blocked Region","region not approved","An approved representation cannot override location policy."],
      ["Raw identifiers in training export","require protected representation","Disclosure must respect the masking requirement."]
    ]),
    'aws-189-retrieval-ready-documents': scenarios("Retrieval-Ready Document Processing", "Fixture", [
      ["Runbook without overlap","[[0,3,\"rotate keys before\"],[3,5,\"restarting workers\"]]","The second chunk starts after the first one."],
      ["Runbook with overlap","[[0,3,\"rotate keys before\"],[2,5,\"before restarting workers\"]]","One word of context is repeated."],
      ["Blank runbook","[]","Whitespace alone produces no chunk."]
    ]),
    'aws-184-sql-and-query-efficiency': scenarios("SQL Grain and Query Efficiency", "Fixture", [
      ["Two credits for one inference run","[200,100,-15]","The naive join repeats the charge."],
      ["Uncredited inference run","[100,100,0]","The left join preserves the charge."],
      ["Other serving day","[0,0,0]","The report excludes other days."]
    ]),
    'aws-185-pipeline-observability': scenarios("Pipeline Observability and Triage", "Fixture", [
      ["Stale RAG release","check publication","No newly served index despite current input."],
      ["Embedding backlog","check consumer capacity","Lag exceeds budget and the source is current."],
      ["Missing index telemetry","collect telemetry","Absence is not a healthy zero."]
    ]),
    'aws-186-data-quality-gates': scenarios("Data Quality Gates and Quarantine", "Fixture", [
      ["Corpus at reject cap","[]","The ten-percent boundary is inclusive."],
      ["Incomplete corpus inventory","[\"coverage\"]","Validity cannot compensate for missing input."],
      ["Too many unparseable documents","[\"reject rate\"]","The ratio exceeds the declared limit."]
    ]),
    'aws-181-catalog-and-partitions': scenarios("Data Catalogs and Partition Pruning", "Fixture", [
      ["One inference date","[[\"tue\"],90]","The predicate uses the partition key."],
      ["All inference dates","[[\"mon\",\"tue\"],210]","No date is excluded by metadata."],
      ["Unregistered log date","[[],0]","No matching partition is visible to the model."]
    ]),
    'aws-182-data-lifecycle-and-warehouse-loading': scenarios("Data Lifecycle and Warehouse Loading", "Fixture", [
      ["Recent embedding snapshot","active","It is below the archive threshold."],
      ["Embedding archive boundary","archive","The archive boundary is inclusive."],
      ["Embedding snapshot on hold","hold","The hold takes priority over age."]
    ]),
    'aws-183-schema-evolution-and-lineage': scenarios("Schema Evolution and Data Lineage", "Fixture", [
      ["Optional evaluator note","[]","Older name-based readers can ignore an evaluator note."],
      ["Latency integer becomes text","[\"latency_ms: type changed\"]","An aggregation could have different semantics."],
      ["Evaluator loses latency","[\"latency_ms: removed\"]","Consumers using the name can break."]
    ]),
    'aws-178-transform-and-publish': scenarios("Transform and Publish Curated Data", "Fixture", [
      ["Clean latency batch","[\"publish\",0,[\"1.250\",\"0.010\"]]","Both readings can be converted exactly."],
      ["Missing latency sample","[\"hold\",1,[]]","The only allowable reject count is zero."],
      ["One quarantined sample","[\"publish\",1,[\"0.000\"]]","The zero is a real reading."]
    ]),
    'aws-179-orchestration-and-recovery': scenarios("Orchestration and Bounded Recovery", "Fixture", [
      ["Recovered corpus extraction","[\"release\",\"ready\"]","All steps succeed within their budgets."],
      ["Corpus role denied","[\"extract\",\"stop\"]","A permanent error blocks dependent work."],
      ["Extraction retry exhausted","[\"extract\",\"exhausted\"]","The first call consumes the entire budget."]
    ]),
    'aws-180-data-store-selection': scenarios("Data Store Selection by Access Pattern", "Fixture", [
      ["Online feature lookup","DynamoDB","The hot path is a known key lookup."],
      ["Model registry transaction","RDS or Aurora","The request needs relational constraints."],
      ["Ad hoc inference-log SQL","S3 and Athena","Occasional SQL can query curated files."]
    ]),
    'aws-175-dea-exam-blueprint': scenarios("DEA-C01 Exam Blueprint and Service Glossary", "Fixture", [
      ["Full practice form","[22,17,14,12]","Largest remainders place two remaining slots."],
      ["Scored-item illustration","[17,13,11,9]","All shares are exact integers."],
      ["Ten RAG study slots","[3,3,2,2]","Remainders favor stores and governance."]
    ]),
    'aws-176-batch-ingestion-and-cdc': scenarios("Batch Ingestion and Change Data Capture", "Fixture", [
      ["Nightly corpus snapshot","[\"a\",\"b\"]","Both records appear once."],
      ["Old edit after corpus withdrawal","[]","A stale update cannot resurrect the record."],
      ["Redelivered document edit","[\"b\"]","The same key and version do not create a second record."]
    ]),
    'aws-177-streaming-and-checkpoints': scenarios("Streaming, Shard Progress, and Checkpoints", "Fixture", [
      ["Next inference event","[{\"a\":5},[\"commit\"]]","An acknowledged write advances only its shard."],
      ["Inference event replay","[{\"a\":5},[\"replay\"]]","A committed position is not a new write."],
      ["Gap beside a healthy shard","[{\"a\":4,\"b\":1},[\"gap\",\"commit\"]]","A gap does not block the unrelated shard."]
    ]),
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
      ["verified healthy canary", "promote", "evidence: [\"tested_artifact\", \"iac_review\", \"restore_drill\", \"telemetry\", \"incident_owner\", \"security_review\", \"accelerator_budget_review\"]; samples: 100; minimum samples: 100; breach: false; reversible: true"],
      ["no restore drill", "hold for evidence", "evidence: [\"tested_artifact\", \"iac_review\", \"telemetry\", \"incident_owner\", \"security_review\", \"accelerator_budget_review\"]; samples: 100; minimum samples: 100; breach: false; reversible: true"],
      ["not enough traffic", "observe canary", "evidence: [\"tested_artifact\", \"iac_review\", \"restore_drill\", \"telemetry\", \"incident_owner\", \"security_review\", \"accelerator_budget_review\"]; samples: 99; minimum samples: 100; breach: false; reversible: true"]
    ]),
    'aws-10-aip-exam-blueprint-and-route': scenarios("AIP-C01 study-hour split", "Diagnostic result", [
      ["All domains at 70% or more", "Weighted split: 31/26/20/12/11", "No weak domain, so hours follow the blueprint weights."],
      ["Domain 3 at 45%", "Domain 3 keeps at least 20% of hours", "A weak domain never drops below its weighted share."],
      ["Domain 5 at 55%, others strong", "Extra hours go to Domain 5", "Low weight does not mean low priority when the score is weak."]
    ]),
    'aws-11-genai-solution-design': scenarios("Design decision trace", "Proposed component", [
      ["Interface VPC endpoint for Bedrock", "Kept: traces to the no-internet constraint", "Every component needs a requirement it satisfies."],
      ["Vector store with no retrieval need", "Removed: untraced complexity", "A component with no requirement adds cost and risk."],
      ["Proof of concept with 3 sample prompts", "Rejected: no baseline or threshold", "Evidence needs a fixed set, a baseline, and a pass bar."]
    ]),
    'aws-12-dynamic-model-routing-and-switching': scenarios("Model routing table", "Request tier", [
      ["Simple FAQ, three models qualify", "Cheapest qualified model", "Pick the lowest cost among models that pass the tier's quality bar."],
      ["Primary model throttled", "Distinct fallback model serves", "A fallback must differ from the primary to add resilience."],
      ["New model tops a public leaderboard", "Held until it passes your evaluation", "Public rankings do not replace your own dataset."]
    ]),
    'aws-13-cross-region-resilience': scenarios("Cross-Region inference and breaker", "Situation", [
      ["EU personal data, capacity spike", "eu. inference profile", "The geographic profile keeps processing inside the EU."],
      ["Five failures in a row", "Breaker opens, fallback serves", "Open state skips the failing path until the cool-down ends."],
      ["Every model path down", "Honest degraded response", "Tell the user what is unavailable instead of guessing."]
    ]),
    'aws-14-custom-model-lifecycle': scenarios("Customization choice", "Need", [
      ["Facts change every week", "Retrieval, not fine-tuning", "Retraining weekly is slow and costly; retrieval stays current."],
      ["Consistent house style across answers", "Fine-tune with LoRA adapters", "Style is a behavior, which adaptation teaches well."],
      ["Canary alarm on online quality", "Roll back to the previous version", "The registry keeps the last approved version ready."]
    ]),
    'aws-15-data-validation-and-multimodal-inputs': scenarios("Input validation gate", "Incoming record", [
      ["Policy PDF with text and metadata", "Accepted to the Knowledge Base", "It passes schema, size, and content checks."],
      ["Empty PDF from a scanner", "Quarantined with a reason", "Bad inputs produce confident bad answers if they reach retrieval."],
      ["Call recording", "Transcribe first, then validate text", "Audio must become text before a text model can use it."]
    ]),
    'aws-16-vector-store-design': scenarios("Vector store fit", "Requirement", [
      ["Lowest operational overhead for RAG", "Knowledge Base with a managed store", "Bedrock manages parsing, chunking, embedding, and sync."],
      ["Vectors next to relational data", "Aurora PostgreSQL with pgvector", "Joins with transactional rows stay in one database."],
      ["One document changed", "Incremental ingestion job", "Only changed sources are re-embedded."]
    ]),
    'aws-17-chunking-embeddings-and-hybrid-search': scenarios("Chunking and hybrid search", "Corpus or query", [
      ["Long manuals with sections", "Hierarchical chunking", "Child chunks match precisely; parents supply context."],
      ["Query uses exact product codes", "Hybrid keyword plus vector search", "Keyword scoring catches exact tokens that embeddings blur."],
      ["Embedding model changed", "Re-embed the whole index", "Vectors from different models do not compare."]
    ]),
    'aws-18-query-handling-and-retrieval-access': scenarios("Query handling", "User query", [
      ["Two questions in one message", "Decompose into sub-queries", "Each part retrieves its own evidence."],
      ["Tenant ID passed as a tool argument", "Rejected: take it from identity", "A model-supplied tenant can be steered to another tenant."],
      ["Vague follow-up question", "Rewrite with conversation context", "Expansion adds the missing terms before retrieval."]
    ]),
    'aws-19-prompt-management-and-governance': scenarios("Prompt release gate", "Change", [
      ["Edit the production prompt draft", "Create a new version first", "Production points at an immutable version, not the draft."],
      ["New version passes the regression set", "Promote with an approval record", "Evidence plus approval makes the change traceable."],
      ["Failure found in production", "Add the input to the regression set", "Every failure becomes a future test."]
    ]),
    'aws-20-strands-agents-and-agent-squad': scenarios("Agent routing", "Incoming message", [
      ["Matches one agent's keywords", "Routed to that agent", "The classifier uses input, agent descriptions, and history."],
      ["Ties between two agents", "Routed to the default agent", "A configured default is safer than a guess."],
      ["Single role, few tools", "Keep one Strands agent", "Add agents only when roles need their own prompt or context."]
    ]),
    'aws-21-safeguarded-agent-workflows': scenarios("Safeguarded agent step", "Agent action", [
      ["Refund above the approval limit", "Pauses for human approval", "Step Functions waits on a task token before acting."],
      ["Same tool called five times", "Stopped at the repetition limit", "Limits stop runaway loops and cost."],
      ["Tool fails", "Structured error returned to the model", "A readable error lets the agent recover or stop cleanly."]
    ]),
    'aws-22-mcp-servers-on-lambda-and-ecs': scenarios("MCP server hosting", "Tool workload", [
      ["Stateless 2-second lookup", "AWS Lambda", "Short, stateless calls fit per-request compute."],
      ["Long-lived sessions or streaming", "Amazon ECS on Fargate", "Containers keep connections and state between calls."],
      ["Customer ID from the model", "Rejected: derive from identity", "Arguments the model controls can be steered."]
    ]),
    'aws-23-agentcore-runtime-gateway-memory': scenarios("AgentCore plan check", "Configuration", [
      ["Gateway with OAuth inbound auth", "Accepted", "Callers must authenticate before tools are reachable."],
      ["Memory namespace without actorId", "Rejected: records could mix users", "Actor-scoped namespaces keep each user's memory separate."],
      ["Session idle for 15 minutes", "Runtime session ends by default", "Idle timeout and 8-hour maximum lifetime bound sessions."]
    ]),
    'aws-24-fm-api-integration-patterns': scenarios("FM API pattern", "Workload", [
      ["Chat user waits for an answer", "ConverseStream", "Streaming shows tokens as they arrive."],
      ["Nightly summaries of 50,000 files", "Batch inference", "Batch suits large, non-urgent jobs at lower cost."],
      ["ThrottlingException under load", "Retry with backoff and jitter", "Throttling is retryable; validation errors are not."]
    ]),
    'aws-25-model-deployment-and-capacity': scenarios("Capacity choice", "Traffic profile", [
      ["Steady high volume, strict latency", "Provisioned Throughput", "Reserved capacity gives predictable throughput."],
      ["Spiky interactive traffic", "On-demand with headroom", "Pay per token and keep quota headroom for peaks."],
      ["Non-urgent background jobs", "Flex or Batch", "Lower priority tiers trade speed for price."]
    ]),
    'aws-26-enterprise-integration-architecture': scenarios("Integration pattern", "Requirement", [
      ["React to new documents in S3", "Amazon EventBridge rule", "Events trigger processing without polling."],
      ["Traffic must stay private", "Interface VPC endpoint", "PrivateLink keeps calls off the public internet."],
      ["On-premises records needed", "Tool over Direct Connect", "Query the source in place instead of copying data."]
    ]),
    'aws-27-bedrock-guardrails': scenarios("Guardrail outcome", "Text checked", [
      ["Request for investment advice", "Blocked by a denied topic", "Denied topics stop off-scope subjects."],
      ["Answer contains an email address", "Masked by the PII filter", "Mask keeps the answer useful while hiding the value."],
      ["Answer not supported by the source", "Blocked by contextual grounding", "Grounding checks compare the answer with the reference."]
    ]),
    'aws-28-prompt-injection-and-output-validation': scenarios("Injection defense", "Input source", [
      ["User asks to ignore instructions", "Prompt attack filter blocks it", "Direct injection is caught on input."],
      ["Retrieved page hides instructions", "Treated as delimited data", "Indirect injection arrives through content, not the user."],
      ["Model returns HTML for a web page", "Escaped before rendering", "Output handling prevents script injection."]
    ]),
    'aws-29-data-security-and-privacy': scenarios("Data protection check", "Data store", [
      ["Vector index built from confidential docs", "Inherits confidential controls", "Embeddings are derived from the text and can leak it."],
      ["Key policy must be audited", "Customer managed KMS key", "You control the key policy and see its use in CloudTrail."],
      ["Agent memory with PII", "PII handling plus expiry", "Memory is a data store with retention rules."]
    ]),
    'aws-30-ai-governance-and-responsible-ai': scenarios("Governance record", "Release", [
      ["Model, prompt, and guardrail versions listed", "Traceable release", "Lineage links answers to the versions that produced them."],
      ["No approval recorded", "Release blocked", "Governance needs an accountable approver."],
      ["Users cannot see sources", "Add citations and AI disclosure", "Transparency supports trust and appeal."]
    ]),
    'aws-31-genai-monitoring-and-observability': scenarios("GenAI monitoring signal", "Observation", [
      ["InvocationThrottles rising", "Capacity or quota problem", "Throttles show requests above quota."],
      ["Input tokens per request doubled", "Retrieval or history grew", "Token growth points at the context, not the model."],
      ["HTTP 200 but grounding falling", "Quality alarm, not error alarm", "GenAI can degrade while every call succeeds."]
    ]),
    'aws-32-token-and-cost-optimization': scenarios("Cost lever", "Change", [
      ["Stable 4,200-token prefix cached", "Large input savings", "Cache reads cost far less than fresh input tokens."],
      ["Variable text before the cache point", "Cache miss every call", "Any change to the prefix breaks the cache."],
      ["Send 20 chunks instead of 4", "Higher cost, little gain", "Rerank and send fewer, better chunks."]
    ]),
    'aws-33-latency-and-throughput-optimization': scenarios("Latency path", "Change", [
      ["Run guardrail beside query rewrite", "No added critical path", "Parallel stages overlap in time."],
      ["Double the input tokens", "Time to first token rises", "The model must process more input before generating."],
      ["Stream the answer", "Users see text sooner", "Streaming improves perceived latency, not total time."]
    ]),
    'aws-34-retrieval-and-pipeline-performance': scenarios("ANN tuning", "ef_search setting", [
      ["64", "Fast but recall 0.91", "Below the 0.95 recall target."],
      ["128", "Recall 0.96 at 81 ms", "Meets recall inside the 120 ms budget."],
      ["256", "Recall 0.97 at 140 ms", "Breaks the latency budget."]
    ]),
    'aws-35-genai-evaluation-systems': scenarios("Evaluation gate", "Result", [
      ["All metrics above thresholds", "Release allowed", "Every metric must pass on its own."],
      ["Correctness up, harmfulness worse", "Release blocked", "A blended score would hide the safety drop."],
      ["Judge from the same family as the model", "Rejected judge setup", "Separate families reduce self-preference bias."]
    ]),
    'aws-36-rag-and-agent-evaluation': scenarios("Layered diagnosis", "Scores", [
      ["Recall high, faithfulness low", "Fix generation grounding", "Retrieval found the passage; the answer ignored it."],
      ["Tool selection low", "Fix tool selection first", "Parameter accuracy matters only with the right tool."],
      ["Right answer in 12 steps", "Step limit exceeded", "Extra steps cost tokens and time."]
    ]),
    'aws-37-troubleshooting-genai-applications': scenarios("Runbook lookup", "Signal", [
      ["ThrottlingException", "Backoff and capacity", "Account quotas were exceeded."],
      ["stopReason max_tokens", "Raise maxTokens", "The output limit cut the answer."],
      ["Same tool called repeatedly", "Fix the tool contract", "Raising the cap stops the loop but not its cause."]
    ]),
    'aws-38-aip-scenario-strategy-and-review': scenarios("Scenario reading", "Phrase in the stem", [
      ["Least operational overhead", "Prefer the managed feature", "The optimization phrase decides between valid options."],
      ["Data must stay in the EU", "Remove global options", "Hard constraints eliminate first."],
      ["Choose two", "Judge each option alone", "Multiple response is several true or false calls."]
    ]),
    'aws-39-agentcore-agent-capstone': scenarios("Capstone cross-check", "Bundle change", [
      ["Prompt version bumped in agent only", "Blocked: governance mismatch", "Versions must agree across the bundle."],
      ["New tool with no scenario", "Blocked: untested tool", "Every callable tool needs an evaluation scenario."],
      ["Live run, all resources verified absent", "Teardown accepted", "Created and verified-absent lists match."]
    ]),
    'aws-100-architecture-decisions': scenarios("Private inference API", "Fixture inputs", [
      ["zones=2, resident=True, managed=True", "Accept", "State the failure scope in zones before choosing a product."],
      ["zones=1, resident=True, managed=True", "Reject", "State the failure scope in zones before choosing a product."],
      ["zones=3, resident=False, managed=True", "Reject", "State the failure scope in zones before choosing a product."]
    ]),
    'aws-101-federation-and-roles': scenarios("Model rollout identities", "Fixture inputs", [
      ["trusted=True, action_allowed=True, denied=False, remaining_minutes=15", "Accept", "The fixture treats authorization inputs as already evaluated; AWS policy evaluation is more nuanced."],
      ["trusted=False, action_allowed=True, denied=False, remaining_minutes=15", "Reject", "The fixture treats authorization inputs as already evaluated; AWS policy evaluation is more nuanced."],
      ["trusted=True, action_allowed=False, denied=False, remaining_minutes=15", "Reject", "The fixture treats authorization inputs as already evaluated; AWS policy evaluation is more nuanced."]
    ]),
    'aws-102-private-network-paths': scenarios("Private model downloads", "Fixture inputs", [
      ["route=True, request_acl=True, reply_acl=True, security_group=True", "Accept", "The stateful group flag admits the initiating flow, while both stateless ACL directions must be allowed."],
      ["route=False, request_acl=True, reply_acl=True, security_group=True", "Reject", "The stateful group flag admits the initiating flow, while both stateless ACL directions must be allowed."],
      ["route=True, request_acl=True, reply_acl=False, security_group=True", "Reject", "The stateful group flag admits the initiating flow, while both stateless ACL directions must be allowed."]
    ]),
    'aws-103-data-and-key-controls': scenarios("Encrypted RAG source corpus", "Fixture inputs", [
      ["https=True, object_read=True, key_decrypt=True, public_policy=False", "Accept", "The workload requires encryption in transit, an authorized decrypt, and no public access."],
      ["https=True, object_read=True, key_decrypt=False, public_policy=False", "Reject", "The workload requires encryption in transit, an authorized decrypt, and no public access."],
      ["https=False, object_read=True, key_decrypt=True, public_policy=False", "Reject", "The workload requires encryption in transit, an authorized decrypt, and no public access."]
    ]),
    'aws-104-ingress-and-edge-protection': scenarios("Model card distribution", "Fixture inputs", [
      ["viewer_tls=True, origin_locked=True, waf_observed=True, healthy=True", "Accept", "A green origin health check cannot establish that edge filtering is unavoidable."],
      ["viewer_tls=True, origin_locked=False, waf_observed=True, healthy=True", "Reject", "A green origin health check cannot establish that edge filtering is unavoidable."],
      ["viewer_tls=True, origin_locked=True, waf_observed=False, healthy=True", "Reject", "A green origin health check cannot establish that edge filtering is unavoidable."]
    ]),
    'aws-105-queues-events-and-workflows': scenarios("Embedding ingestion queue", "Fixture inputs", [
      ["visibility_s=61, processing_s=60, idempotent=True, delete_after_write=True", "Accept", "A timeout longer than one observed attempt is a fixture requirement, not an exactly-once guarantee."],
      ["visibility_s=60, processing_s=60, idempotent=True, delete_after_write=True", "Reject", "A timeout longer than one observed attempt is a fixture requirement, not an exactly-once guarantee."],
      ["visibility_s=30, processing_s=60, idempotent=True, delete_after_write=True", "Reject", "A timeout longer than one observed attempt is a fixture requirement, not an exactly-once guarantee."]
    ]),
    'aws-106-multi-az-availability': scenarios("Multi-AZ inference and feedback", "Fixture inputs", [
      ["zone_a_replicas=2, zone_b_replicas=2, needed=2, writer_failover=True", "Accept", "The smaller surviving zone determines the worst-case capacity in this two-zone model."],
      ["zone_a_replicas=2, zone_b_replicas=1, needed=2, writer_failover=True", "Reject", "The smaller surviving zone determines the worst-case capacity in this two-zone model."],
      ["zone_a_replicas=1, zone_b_replicas=2, needed=2, writer_failover=True", "Reject", "The smaller surviving zone determines the worst-case capacity in this two-zone model."]
    ]),
    'aws-107-backup-and-disaster-recovery': scenarios("Inference service recovery", "Fixture inputs", [
      ["loss_min=15, restore_min=60, rpo=15, rto=60, restore_verified=True", "Accept", "Meeting one objective does not offset exceeding the other."],
      ["loss_min=16, restore_min=55, rpo=15, rto=60, restore_verified=True", "Reject", "Meeting one objective does not offset exceeding the other."],
      ["loss_min=4, restore_min=61, rpo=15, rto=60, restore_verified=True", "Reject", "Meeting one objective does not offset exceeding the other."]
    ]),
    'aws-108-scaling-and-load-distribution': scenarios("GPU inference queue drain", "Fixture inputs", [
      ["backlog=80, seconds_per_item=5, deadline_s=100, max_workers=4", "Accept", "The ideal drain bound assumes parallel work, no new items, and no downstream saturation."],
      ["backlog=81, seconds_per_item=5, deadline_s=100, max_workers=4", "Reject", "The ideal drain bound assumes parallel work, no new items, and no downstream saturation."],
      ["backlog=120, seconds_per_item=5, deadline_s=100, max_workers=6", "Accept", "The ideal drain bound assumes parallel work, no new items, and no downstream saturation."]
    ]),
    'aws-109-storage-access-patterns': scenarios("Model weights and vector index I/O", "Fixture inputs", [
      ["horizon_s=1, bytes_per_io=4194304, operations=64, limit_iops=100, limit_mib_s=256", "Accept", "The idealized budget treats operations and byte throughput as two independent ceilings."],
      ["horizon_s=1, bytes_per_io=4194304, operations=65, limit_iops=100, limit_mib_s=256", "Reject", "The idealized budget treats operations and byte throughput as two independent ceilings."],
      ["horizon_s=1, bytes_per_io=4096, operations=101, limit_iops=100, limit_mib_s=256", "Reject", "The idealized budget treats operations and byte throughput as two independent ceilings."]
    ]),
    'aws-110-elastic-compute': scenarios("RAG request compute", "Fixture inputs", [
      ["burst=12, account_free=16, reserved=12, warm=10, max_cold=2", "Accept", "The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast."],
      ["burst=13, account_free=16, reserved=12, warm=10, max_cold=3", "Reject", "The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast."],
      ["burst=12, account_free=11, reserved=12, warm=10, max_cold=2", "Reject", "The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast."]
    ]),
    'aws-111-relational-data-performance': scenarios("Prediction metadata database", "Fixture inputs", [
      ["write_connections=12, read_connections=50, pool_limit=20, replica=True, strict_reads=False", "Accept", "Replica reads can relieve the writer only when the workload tolerates replica lag."],
      ["write_connections=12, read_connections=50, pool_limit=20, replica=True, strict_reads=True", "Reject", "Replica reads can relieve the writer only when the workload tolerates replica lag."],
      ["write_connections=12, read_connections=50, pool_limit=20, replica=False, strict_reads=False", "Reject", "Replica reads can relieve the writer only when the workload tolerates replica lag."]
    ]),
    'aws-112-key-value-and-cache': scenarios("Inference result cache keys", "Fixture inputs", [
      ["total_writes=400, hot_share_percent=20, partitions=5, per_partition_max=100", "Accept", "This conservative teaching bound is not the real DynamoDB partition allocator."],
      ["total_writes=400, hot_share_percent=40, partitions=5, per_partition_max=100", "Reject", "This conservative teaching bound is not the real DynamoDB partition allocator."],
      ["total_writes=400, hot_share_percent=10, partitions=2, per_partition_max=100", "Reject", "This conservative teaching bound is not the real DynamoDB partition allocator."]
    ]),
    'aws-113-regional-and-global-networking': scenarios("Global model delivery and inference", "Fixture inputs", [
      ["requires_cache=True, requires_static_ip=False, tls=True, cache=True, static_ip=False", "Accept", "Flags describe observed capabilities for one candidate, rather than implying one service supplies both."],
      ["requires_cache=True, requires_static_ip=False, tls=True, cache=False, static_ip=True", "Reject", "Flags describe observed capabilities for one candidate, rather than implying one service supplies both."],
      ["requires_cache=False, requires_static_ip=True, tls=True, cache=False, static_ip=True", "Accept", "Flags describe observed capabilities for one candidate, rather than implying one service supplies both."]
    ]),
    'aws-114-ingestion-and-transformation': scenarios("Replayable model telemetry", "Fixture inputs", [
      ["retention_h=24, outage_h=10, catchup_h=14, can_replay=True", "Accept", "The lab uses a deliberately conservative replay window that covers the outage and catch-up."],
      ["retention_h=24, outage_h=11, catchup_h=14, can_replay=True", "Reject", "The lab uses a deliberately conservative replay window that covers the outage and catch-up."],
      ["retention_h=24, outage_h=10, catchup_h=14, can_replay=False", "Reject", "The lab uses a deliberately conservative replay window that covers the outage and catch-up."]
    ]),
    'aws-115-storage-lifecycle-economics': scenarios("Model checkpoint retention", "Fixture inputs", [
      ["storage=40, retrieval=25, requests=4, early_delete=0, budget=70, restore_min=1, deadline_min=2", "Accept", "All prices are fixture integers in cents and the result is not an AWS quote."],
      ["storage=40, retrieval=25, requests=4, early_delete=5, budget=70, restore_min=1, deadline_min=2", "Reject", "All prices are fixture integers in cents and the result is not an AWS quote."],
      ["storage=20, retrieval=5, requests=1, early_delete=0, budget=70, restore_min=3, deadline_min=2", "Reject", "All prices are fixture integers in cents and the result is not an AWS quote."]
    ]),
    'aws-116-compute-purchasing': scenarios("GPU capacity and training interruption", "Fixture inputs", [
      ["fixed_spend=60, variable_spend=40, ceiling=100, spot_fraction=25, interruptible=True", "Accept", "This workload-level rule models interruption acceptance, not fleet diversification."],
      ["fixed_spend=60, variable_spend=41, ceiling=100, spot_fraction=25, interruptible=True", "Reject", "This workload-level rule models interruption acceptance, not fleet diversification."],
      ["fixed_spend=60, variable_spend=40, ceiling=100, spot_fraction=25, interruptible=False", "Reject", "This workload-level rule models interruption acceptance, not fleet diversification."]
    ]),
    'aws-117-database-cost-models': scenarios("Inference metadata billing", "Fixture inputs", [
      ["base_cost=50, requests=10, unit_cost=3, io_cost=20, ceiling=100", "Accept", "A simulated request already represents billing units, not one universal AWS API-call rate."],
      ["base_cost=50, requests=11, unit_cost=3, io_cost=20, ceiling=100", "Reject", "A simulated request already represents billing units, not one universal AWS API-call rate."],
      ["base_cost=75, requests=0, unit_cost=3, io_cost=20, ceiling=100", "Accept", "A simulated request already represents billing units, not one universal AWS API-call rate."]
    ]),
    'aws-118-network-cost-models': scenarios("Training dataset transfer", "Fixture inputs", [
      ["fixed=100, regional_gb=10, regional_rate=2, nat_gb=20, nat_rate=4, ceiling=200", "Accept", "Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB."],
      ["fixed=100, regional_gb=11, regional_rate=2, nat_gb=20, nat_rate=4, ceiling=200", "Reject", "Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB."],
      ["fixed=100, regional_gb=10, regional_rate=2, nat_gb=21, nat_rate=4, ceiling=200", "Reject", "Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB."]
    ]),
    'aws-119-observability-and-budget-guardrails': scenarios("Inference error and spend alerts", "Fixture inputs", [
      ["projected=85, ceiling=100, alarm_received=True, budget_received=True, ttl_hours=2", "Accept", "A timely notification is evidence of routing, not a substitute for the local spend gate."],
      ["projected=101, ceiling=100, alarm_received=True, budget_received=True, ttl_hours=2", "Reject", "A timely notification is evidence of routing, not a substitute for the local spend gate."],
      ["projected=85, ceiling=100, alarm_received=False, budget_received=True, ttl_hours=2", "Reject", "A timely notification is evidence of routing, not a substitute for the local spend gate."]
    ]),
    'aws-120-architecture-tradeoff-review': scenarios("Inference architecture review", "Fixture inputs", [
      ["zones=2, loss_min=15, restore_min=60, cost=100, managed=True", "Accept", "These numbers are a stakeholder's fixture limits, not default AWS architecture goals."],
      ["zones=1, loss_min=1, restore_min=5, cost=60, managed=True", "Reject", "These numbers are a stakeholder's fixture limits, not default AWS architecture goals."],
      ["zones=2, loss_min=16, restore_min=55, cost=80, managed=True", "Reject", "These numbers are a stakeholder's fixture limits, not default AWS architecture goals."]
    ]),
    'aws-121-mcp-service-capstone': scenarios("MCP retrieval capstone", "Fixture inputs", [
      ["iam=True, errors_alarm=True, budget=True, tool_ok=True, deleted=True", "Accept", "A successful tool response does not demonstrate a successful lifecycle."],
      ["iam=False, errors_alarm=True, budget=True, tool_ok=True, deleted=True", "Reject", "A successful tool response does not demonstrate a successful lifecycle."],
      ["iam=True, errors_alarm=False, budget=True, tool_ok=True, deleted=True", "Reject", "A successful tool response does not demonstrate a successful lifecycle."]
    ]),
    'aws-200-cloudops-operator-workflow': scenarios("Route operator evidence", "Signal, mutation and alarm state", [
      ["Embedding queue at baseline","baseline","Fixture 1: compare the changed inputs with the decision table below."],
      ["Embedding queue ages after a model release","correlate","Fixture 2: compare the changed inputs with the decision table below."],
      ["Embedding worker errors without a release","triage","Fixture 3: compare the changed inputs with the decision table below."],
      ["One slow embedding request","observe","Fixture 4: compare the changed inputs with the decision table below."],
      ["Release and alarm without retrieval impact","baseline","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-201-cloudwatch-metrics-logs-and-alarms': scenarios("Alarm window", "Recent samples", [
      ["Two slow inference intervals","alarm","Fixture 1: compare the changed inputs with the decision table below."],
      ["One slow inference interval","ok","Fixture 2: compare the changed inputs with the decision table below."],
      ["Missing request latency during idle time","ok","Fixture 3: compare the changed inputs with the decision table below."],
      ["Missing inference worker heartbeat","alarm","Fixture 4: compare the changed inputs with the decision table below."],
      ["Inference latency exactly at threshold","alarm","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-202-incident-remediation-and-performance': scenarios("Identify the limiting layer", "Backlog and saturation", [
      ["Embedding queue within freshness objective","observe","Fixture 1: compare the changed inputs with the decision table below."],
      ["Model input volume saturated","storage","Fixture 2: compare the changed inputs with the decision table below."],
      ["Tokenizer CPU saturated","compute","Fixture 3: compare the changed inputs with the decision table below."],
      ["Retrieval metadata connections saturated","database","Fixture 4: compare the changed inputs with the decision table below."],
      ["Tokenizer CPU and input volume saturated","investigate","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-203-elasticity-and-high-availability': scenarios("Decide whether capacity is usable", "Healthy targets and work per target", [
      ["Balanced GPU fleet at backlog target","hold","Fixture 1: compare the changed inputs with the decision table below."],
      ["Inference backlog above target","scale out","Fixture 2: compare the changed inputs with the decision table below."],
      ["Ready model targets in one zone","restore zone diversity","Fixture 3: compare the changed inputs with the decision table below."],
      ["No ready model targets","restore service","Fixture 4: compare the changed inputs with the decision table below."],
      ["Uneven GPU counts across healthy zones","hold","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-204-backup-restore-and-disaster-recovery': scenarios("Evaluate a recovery drill", "Recovery point and elapsed time", [
      ["RAG restore meets both objectives","objectives met","Fixture 1: compare the changed inputs with the decision table below."],
      ["Too much ingestion progress lost","RPO","Fixture 2: compare the changed inputs with the decision table below."],
      ["Retrieval becomes usable too late","RTO","Fixture 3: compare the changed inputs with the decision table below."],
      ["Both RAG recovery bounds missed","RPO + RTO","Fixture 4: compare the changed inputs with the decision table below."],
      ["Known document cannot be retrieved","invalid restore","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-205-cloudformation-and-safe-provisioning': scenarios("Gate a stack update", "Drift, replacement, and recovery evidence", [
      ["Manual inference security group hotfix","reconcile drift","Fixture 1: compare the changed inputs with the decision table below."],
      ["Retrieval database replacement without a drill","require recovery proof","Fixture 2: compare the changed inputs with the decision table below."],
      ["Retrieval database replacement with restore proof","review for execution","Fixture 3: compare the changed inputs with the decision table below."],
      ["Stateless inference worker replacement","review for execution","Fixture 4: compare the changed inputs with the decision table below."],
      ["In-place retrieval database change","review for execution","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-206-systems-manager-and-staged-rollouts': scenarios("Gate rollout progression", "Canary verdict, errors, and overlap", [
      ["Healthy inference canary and no errors","advance batch","Fixture 1: compare the changed inputs with the decision table below."],
      ["Patch succeeds but model canary fails","stop rollout","Fixture 2: compare the changed inputs with the decision table below."],
      ["GPU patch error limit reached","stop rollout","Fixture 3: compare the changed inputs with the decision table below."],
      ["GPU patch still within the local gate","advance batch","Fixture 4: compare the changed inputs with the decision table below."],
      ["Duplicate GPU rollout already active","deduplicate","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-207-identity-and-compliance-evidence': scenarios("Choose the evidence source", "Question the responder must answer", [
      ["Who changed the training bucket policy","CloudTrail","Fixture 1: compare the changed inputs with the decision table below."],
      ["Does the corpus bucket meet the rule","Config","Fixture 2: compare the changed inputs with the decision table below."],
      ["Can an external principal reach the corpus","IAM Access Analyzer","Fixture 3: compare the changed inputs with the decision table below."],
      ["Is training-role behavior suspicious","GuardDuty","Fixture 4: compare the changed inputs with the decision table below."],
      ["Was the training-data change safe","clarify the question","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-208-data-protection-and-key-operations': scenarios("Separate the authorization gates", "Resource, caller, and key permissions", [
      ["Embedding bucket blocks the restore role","check resource authorization","Fixture 1: compare the changed inputs with the decision table below."],
      ["Embedding artifact key disabled","check key state","Fixture 2: compare the changed inputs with the decision table below."],
      ["Restore role IAM lacks decrypt","check cross-account key authorization","Fixture 3: compare the changed inputs with the decision table below."],
      ["Owning key policy denies the restore role","check cross-account key authorization","Fixture 4: compare the changed inputs with the decision table below."],
      ["Both accounts authorize embedding decrypt","authorization ready","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-209-vpc-connectivity-and-troubleshooting': scenarios("Trace a private TCP dependency", "Route, security group, ACL, and listener", [
      ["Wrong RAG subnet association","route","Fixture 1: compare the changed inputs with the decision table below."],
      ["Embedding listener port blocked","security group","Fixture 2: compare the changed inputs with the decision table below."],
      ["Forward embedding request denied","forward ACL","Fixture 3: compare the changed inputs with the decision table below."],
      ["Return ephemeral ports blocked","return ACL","Fixture 4: compare the changed inputs with the decision table below."],
      ["No embedding process accepts the port","listener","Fixture 5: compare the changed inputs with the decision table below."],
      ["Network and embedding listener appear ready","test the application","Fixture 6: compare the changed inputs with the decision table below."]
    ]),
    'aws-210-dns-and-content-delivery': scenarios("Trace stale responses", "Authoritative DNS, resolver, edge, and origin", [
      ["Authoritative record points to old inference gateway","inspect authoritative DNS","Fixture 1: compare the changed inputs with the decision table below."],
      ["Resolver caches the old inference endpoint","inspect resolver cache","Fixture 2: compare the changed inputs with the decision table below."],
      ["Edge caches a stale public model manifest","inspect edge cache","Fixture 3: compare the changed inputs with the decision table below."],
      ["Origin serves the old model manifest","inspect origin response","Fixture 4: compare the changed inputs with the decision table below."],
      ["Gateway and model manifest agree","verify client response","Fixture 5: compare the changed inputs with the decision table below."]
    ]),
    'aws-219-cloudops-incident-capstone': scenarios("Gate production handoff", "Evidence gates", [
      ["RAG incident lacks a validated timeline","collect incident evidence","Fixture 1: compare the changed inputs with the decision table below."],
      ["Retrieval rollback lacks compatible restore proof","validate recovery or rollback","Fixture 2: compare the changed inputs with the decision table below."],
      ["Rollback ran but new documents are not retrievable","continue workload verification","Fixture 3: compare the changed inputs with the decision table below."],
      ["Only an internal RAG probe succeeded","seek independent verification","Fixture 4: compare the changed inputs with the decision table below."],
      ["Client citation probe and second observer agree","close with evidence","Fixture 5: compare the changed inputs with the decision table below."],
      ["Answers are fast but cite the wrong source version","continue workload verification","Fixture 6: compare the changed inputs with the decision table below."]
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
      ["Approved embedding worker scan", "Archived by suppression rule", "The rule matches the finding type, embedding worker, and approved scanner IP."],
      ["High-severity inference worker probe", "Page on-call and open incident", "The finding is outside the suppression scope, so high severity pages."],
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
    }),
    'aws-150-sap-c03-architecture-review': scenarios("SAP-C03 Architecture Review", "gateway work ms / queue handoff ms / acknowledgement limit ms", [
      ["durable GPU-job handoff — 500 / 300 / 800","PASS","The fixture meets the modeled gate."],
      ["faster enqueue path — 200 / 150 / 800","PASS","The fixture meets the modeled gate."],
      ["waiting on inference exceeds deadline — 1100 / 300 / 800","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-151-event-driven-and-container-platforms': scenarios("Event-Driven and Container Platforms", "retention hours / embedding lag hours / replay buffer hours", [
      ["embedding checkpoint still retained — 36 / 24 / 12","PASS","The fixture meets the modeled gate."],
      ["longer revision retention — 72 / 36 / 12","PASS","The fixture meets the modeled gate."],
      ["embedding checkpoint expired — 24 / 24 / 12","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-152-bedrock-rag-and-inference': scenarios("Bedrock, RAG, and ML Inference", "cited / answerable / coverage percent / forbidden hits", [
      ["Baseline — 94 / 100 / 94 / 0","PASS","The fixture meets the modeled gate."],
      ["Alternate — 99 / 100 / 94 / 0","PASS","The fixture meets the modeled gate."],
      ["Boundary failure — 99 / 100 / 94 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-153-agentcore-and-human-approval': scenarios("AgentCore Tool Boundaries and Human Approval", "ttl minutes / approved cents / proposed cents / prior executions", [
      ["Baseline — 5 / 1200 / 1200 / 0","PASS","The fixture meets the modeled gate."],
      ["Alternate — 15 / 1200 / 1200 / 0","PASS","The fixture meets the modeled gate."],
      ["Boundary failure — 0 / 1200 / 1200 / 0","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-154-hybrid-connectivity-and-transit': scenarios("Hybrid Connectivity and Transit Routing", "inference Mbps / headroom Mbps / VPN capacity Mbps", [
      ["prediction traffic fits backup — 400 / 100 / 500","PASS","The fixture meets the modeled gate."],
      ["higher-capacity backup link — 400 / 100 / 720","PASS","The fixture meets the modeled gate."],
      ["VPN saturates under inference load — 400 / 100 / 320","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-155-storage-data-and-database-boundaries': scenarios("Storage, Lakehouse, and Database Boundaries", "publication writes / slow writes / incorrect assignments", [
      ["dataset assignments stay consistent — 100 / 1 / 0","PASS","The fixture meets the modeled gate."],
      ["all writes within latency budget — 100 / 0 / 0","PASS","The fixture meets the modeled gate."],
      ["training run uses incorrect revision — 100 / 0 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-156-identity-and-key-separation': scenarios("Identity and Key Separation", "session age / session TTL / dataset allow / key allow / explicit deny", [
      ["training role can decrypt approved data — 19 / 20 / 1 / 1 / 0","PASS","The fixture meets the modeled gate."],
      ["fresh training session — 0 / 20 / 1 / 1 / 0","PASS","The fixture meets the modeled gate."],
      ["training session expired — 20 / 20 / 1 / 1 / 0","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-157-organization-governance-and-audit': scenarios("Organization Governance and Audit", "archive days / model-audit days required / independent archive", [
      ["model audit retention met — 365 / 365 / 1","PASS","The fixture meets the modeled gate."],
      ["longer protected trail history — 730 / 365 / 1","PASS","The fixture meets the modeled gate."],
      ["model audit history expires too early — 90 / 365 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-158-compliance-and-protection-controls': scenarios("Compliance and Protection Controls", "exception age / max age / raw evaluation rows / approved Region", [
      ["approved aggregate evaluation — 14 / 14 / 0 / 1","PASS","The fixture meets the modeled gate."],
      ["fresh evaluation exception — 7 / 14 / 0 / 1","PASS","The fixture meets the modeled gate."],
      ["model-evaluation exception expired — 21 / 14 / 0 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-159-compute-and-inference-unit-economics': scenarios("Compute and Inference Unit Economics", "attempt cents / retry cents / valid forecasts / ceiling cents", [
      ["quality-passing baseline — 3200 / 800 / 100 / 40","PASS","The fixture meets the modeled gate."],
      ["batching reduces forecast cost — 2800 / 300 / 100 / 40","PASS","The fixture meets the modeled gate."],
      ["accelerator retries breach cost ceiling — 3200 / 2000 / 100 / 40","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-160-network-and-storage-economics': scenarios("Network and Storage Economics", "origin cents / cache cents / weight GB delivered / cents per GB", [
      ["model distribution meets blended budget — 1400 / 400 / 100 / 18","PASS","The fixture meets the modeled gate."],
      ["cache absorbs model rollout — 900 / 400 / 100 / 18","PASS","The fixture meets the modeled gate."],
      ["cold-model traffic breaches budget — 2000 / 400 / 100 / 18","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-161-cost-allocation-and-lifecycle': scenarios("Cost Allocation and Lifecycle", "metered inference units / attributed units / residual ceiling percent", [
      ["inference bill reconciles — 100 / 95 / 5","PASS","The fixture meets the modeled gate."],
      ["more calls tagged to tenants — 100 / 98 / 5","PASS","The fixture meets the modeled gate."],
      ["unknown inference usage exceeds ceiling — 100 / 89 / 5","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-162-migration-waves-and-cutover': scenarios("Migration Waves and Cutover", "catalog lag seconds / lag ceiling / result mismatches / writes frozen", [
      ["model cutover gate passes — 30 / 30 / 0 / 1","PASS","The fixture meets the modeled gate."],
      ["catalog caught up before cutover — 12 / 30 / 0 / 1","PASS","The fixture meets the modeled gate."],
      ["knowledge catalog lag blocks promotion — 75 / 30 / 0 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-163-disaster-recovery-and-backup': scenarios("Disaster Recovery and Backup", "detect min / restore min / citation validation min / lost updates min / RTO / RPO", [
      ["cited retrieval restored in time — 6 / 28 / 6 / 10 / 40 / 10","PASS","The fixture meets the modeled gate."],
      ["warm vector recovery — 6 / 20 / 6 / 3 / 40 / 10","PASS","The fixture meets the modeled gate."],
      ["vector restore exceeds RTO — 8 / 46 / 8 / 4 / 40 / 10","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-164-continuity-and-failure-experiments': scenarios("Continuity and Failure Experiments", "failed prediction probes / requests / stop percent / alarm live", [
      ["prediction failures within stop budget — 3 / 100 / 3 / 1","PASS","The fixture meets the modeled gate."],
      ["fewer invalid predictions — 1 / 100 / 3 / 1","PASS","The fixture meets the modeled gate."],
      ["prediction failures trigger abort — 8 / 100 / 3 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-165-infrastructure-delivery-and-rollback': scenarios("Infrastructure Delivery and Rollback", "failed AI canary probes / requests / max percent / same bundle / verified", [
      ["approved bundle and quality canary pass — 2 / 100 / 2 / 1 / 1","PASS","The fixture meets the modeled gate."],
      ["lower canary failure rate — 1 / 100 / 2 / 1 / 1","PASS","The fixture meets the modeled gate."],
      ["model canary exceeds failure ceiling — 5 / 100 / 2 / 1 / 1","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-166-observability-evaluation-and-remediation': scenarios("Observability, Evaluation, and Remediation", "completions / invalid / started / goal percent", [
      ["Baseline — 100 / 1 / 100 / 99","PASS","The fixture meets the modeled gate."],
      ["Alternate — 100 / 0 / 100 / 99","PASS","The fixture meets the modeled gate."],
      ["Boundary failure — 100 / 5 / 100 / 99","BLOCK","At least one required condition failed. Check the lesson’s rule for these inputs."]
    ]),
    'aws-167-solution-architecture-packet': scenarios("Solution Architecture Packet", "RAG design / agent security / inference cost / retrieval recovery / release operations", [
      ["RAG release evidence accepted — 1 / 1 / 1 / 1 / 1","PASS","The fixture meets the modeled gate."],
      ["approval budget and rollout evidence repaired — 1 / 1 / 1 / 1 / 1","PASS","The owners accepted fresh security, cost, and operations evidence."],
      ["tool approval, retry cost and cutover unproved — 1 / 0 / 0 / 1 / 0","BLOCK","Collect evidence on approval expiry, retry costs, and the cutover drill before release."]
    ]),
    'aws-130-dva-c03-exam-map': scenarios("DVA-C03 scope gate", "Proposed study task", [
      ["Configure a DLQ for an SQS consumer", "In scope: Development with AWS Services", "Handling Lambda and queue errors is a developer task in Task 1.2."],
      ["Design a multi-Region microservice architecture", "Out of scope", "The guide lists architecture design as out of scope for this candidate."],
      ["Apply an existing guardrail to model calls", "In scope: Security", "Applying input and output filtering is Task 2.3; designing the safety framework is not."]
    ]),
    'aws-131-decoupling-and-event-patterns': scenarios("Integration choice", "Requirement", [
      ["User needs the generated answer now", "Synchronous API", "The response must carry the answer, so a queue would only add a wait."],
      ["Scorer, analytics, and feedback each read every answer", "SNS topic with an SQS queue per consumer", "Each consumer gets its own copy and its own buffer."],
      ["Only low-confidence answers need human review", "EventBridge rule with a content pattern", "The rule filters events before any reviewer runs."],
      ["5,000 manuals uploaded at once", "SQS queue in front of the embedding worker", "The backlog drains at a rate the model quota accepts instead of throttling."]
    ]),
    'aws-132-sdk-retries-and-idempotency': scenarios("Retry decision", "Error on attempt 1 of 3", [
      ["ThrottlingException from InvokeModel, request ID key", "Retry after backoff", "Model throttling is transient and the request ID makes the repeat safe."],
      ["AccessDeniedException on the model", "Do not retry", "The same request will be denied again; grant model access."],
      ["ValidationException: prompt too long", "Do not retry", "The same input fails every time; trim the retrieved context first."],
      ["Timeout storing the answer, no idempotency key", "Do not retry blindly", "The first write may have succeeded; add a key before retrying."]
    ]),
    'aws-133-api-gateway-validation-and-stages': scenarios("Front-door outcome", "Request", [
      ["/ask on prod, valid token, missing question", "400 Bad Request", "The validator rejects the body before the function or the model runs."],
      ["/ask on prod, no token", "401 Unauthorized", "The authorizer has nothing to evaluate, so the integration never runs."],
      ["/ask from a key over its usage plan rate", "429 Too Many Requests", "Throttling stops the flood before it spends model quota."],
      ["/ask on dev, valid request", "200 via alias dev", "The stage variable selects the alias with the prompt under test."]
    ]),
    'aws-134-streaming-data-with-kinesis': scenarios("Partition key effect", "Key choice for 4 shards", [
      ["Conversation ID, 50,000 chats", "Load spreads across shards", "Each conversation keeps its order and no single shard carries most traffic."],
      ["Model name, 3 values", "Hot shard likely", "Three keys can reach at most three shards, and the busiest model dominates."],
      ["Random value per record", "Even load, no per-conversation order", "Spreading is perfect but a chat's events no longer share a shard."]
    ]),
    'aws-135-lambda-configuration-and-vpc': scenarios("Configuration review", "Function setup", [
      ["Embedding worker in a VPC, calls Bedrock Runtime, no endpoint or NAT", "Model calls time out", "A VPC function has no public IP; add an interface endpoint or a NAT route."],
      ["Timeout 60 s, chunk queue visibility 120 s", "Visibility timeout too short", "Lambda recommends at least six times the function timeout, so 360 s here; otherwise chunks are embedded twice."],
      ["VECTOR_DB_PASSWORD in environment variables", "Move to Secrets Manager", "Environment variables are configuration, not a secret store; MODEL_ID can stay."]
    ]),
    'aws-136-lambda-event-sources-and-failures': scenarios("Failure path by invocation model", "Event source", [
      ["Manual uploaded to S3 (asynchronous)", "Lambda retries, then on-failure destination", "Without a destination or DLQ, the exhausted event is discarded and the manual is never indexed."],
      ["Chunk queue in SQS (event source mapping)", "Chunk returns; DLQ after maxReceiveCount", "The DLQ is set on the source queue's redrive policy; report batch item failures to spare good chunks."],
      ["Inference event stream in Kinesis (event source mapping)", "Shard waits while the batch retries", "Bisect the batch and set an on-failure destination so token dashboards keep moving."]
    ]),
    'aws-137-dynamodb-keys-and-access-patterns': scenarios("Read plan", "Lookup (table key: conversationId + turnAt)", [
      ["conversationId and turnAt known", "GetItem", "The full primary key identifies one turn."],
      ["conversationId known, last hour of turns for the context window", "Query on the table", "Partition key equality plus a sort key condition."],
      ["feedback = DOWN, strongly consistent", "Not supported on a GSI", "Use an eventually consistent GSI query or change the requirement."]
    ]),
    'aws-138-caching-and-data-lifecycle': scenarios("Cache and lifecycle outcome", "Scenario", [
      ["Same question asked again within the answer TTL", "Cache hit", "The cached answer is returned with no retrieval or model call."],
      ["Same question after the index version changed", "Cache miss", "The key includes the index version, so the old answer is not served."],
      ["Conversation turn with TTL 10 minutes ago", "Filter it out", "TTL deletion runs in the background, so the turn can still be read."],
      ["Prompt log object aged 120 days", "Glacier Flexible Retrieval", "Past the 90-day transition but before the 365-day expiration."]
    ]),
    'aws-139-application-auth-and-federation': scenarios("Token check", "Access token presented to the RAG API", [
      ["Right pool, right client, not expired, has rag/ask on /ask", "Valid", "Authentication and authorization both pass."],
      ["Right pool and client, expired one minute ago", "Expired", "A correct signature does not extend the expiry."],
      ["Valid token without the rag/ingest scope on a document upload", "Missing scope", "The user may ask questions but this method needs another permission."]
    ]),
    'aws-140-encryption-and-sensitive-data': scenarios("Protection choice", "Data or requirement", [
      ["Encrypt a 2 MB policy document before indexing", "GenerateDataKey envelope encryption", "KMS Encrypt accepts at most 4 KB, so encrypt locally with a data key."],
      ["Vector store password rotated every 30 days", "AWS Secrets Manager", "Managed rotation and scoped access fit credentials."],
      ["Vector store host must never see plaintext chunks", "Client-side encryption", "Server-side encryption decrypts inside the service on read."],
      ["Email address pasted into a prompt and logged", "Mask with a data protection policy", "Prompts are sensitive fields; redact before logging or before the model call."]
    ]),
    'aws-141-securing-ai-service-integrations': scenarios("Agent tool call decision", "Tool call requested by the model", [
      ["lookup_order on the user's own order", "Allow", "The session user owns the order and the tool is not sensitive."],
      ["issue_refund on another user's order", "Deny: cross-user access", "The model's arguments cannot widen the user's permissions."],
      ["issue_refund of 250 on own order, no approval", "Hold for human approval", "Refunds above the threshold need a recorded approval."]
    ]),
    'aws-142-packaging-and-environment-config': scenarios("Package choice", "Function build", [
      ["Answer handler calling a hosted model, 12 MB zipped", ".zip archive", "Well inside the direct upload and unzipped limits."],
      ["Local reranker model and runtime, 600 MB unzipped", "Container image", "Over the 250 MB unzipped limit for .zip plus layers."],
      ["Same 30 MB tokenizer used by eight functions", ".zip with a shared layer", "One layer version is uploaded once and pinned by each function."]
    ]),
    'aws-143-tests-events-and-ai-assisted-development': scenarios("Test review", "Test or fixture", [
      ["Manual-upload fixture missing Records[0].s3.object.key", "Reject the fixture", "The handler reads that path, so the test would not match a real event."],
      ["Generated trimmer test passes on real and broken code", "Weak test", "It cannot fail, so it does not protect the behavior."],
      ["Unit test asserts the model's exact wording", "Reject the test", "Model output varies; stub the model and assert on what the code controls."],
      ["Deployed test against the test alias", "Integration evidence", "The live alias moves only after this passes."]
    ]),
    'aws-144-container-images-and-orchestration': scenarios("Container release check", "Setting", [
      ["Image rag-reranker:latest, tag mutability on", "Pin by digest or immutable tag", "The tag can move after evaluation, so production may serve an untested model."],
      ["Model server requests 1 GPU on Fargate", "Use EC2 GPU container instances", "Fargate does not support the gpu parameter."],
      ["Model server reads weights from S3, only an execution role set", "Add a task role", "The execution role serves the agent, not application calls."],
      ["Desired 4 GPU tasks, minimum 50%, maximum 200%", "Between 2 and 8 tasks, 8 GPUs at peak", "Spare GPUs for the surge cost money; maximum 100% needs none but halves capacity."]
    ]),
    'aws-145-iac-and-pipelines': scenarios("Pipeline gate", "Change reaching production", [
      ["Prompt and code change, tests and answer evaluation passed, no replacements", "Auto-approve allowed", "Every check passed and no stateful resource is replaced."],
      ["Change set replaces the OpenSearch domain holding the vector index", "Manual approval required", "Replacing it deletes every embedding; a person must decide."],
      ["Answer evaluation failed on the fixed question set", "Reject the release", "A failed check stops the pipeline before production."],
      ["Deploy stage placed before the Test stage", "Reject the pipeline", "Production must deploy only artifacts that passed tests."]
    ]),
    'aws-146-deployment-strategies-and-rollback': scenarios("Traffic shift and rollback", "Model upgrade configuration, alarm at minute 3", [
      ["LambdaCanary10Percent5Minutes", "Rolled back at 10%", "The alarm fired before the remaining 90% shifted at minute 5."],
      ["LambdaLinear10PercentEvery1Minute", "Rolled back at 40%", "Linear added 10% at minutes 0 to 3 before the alarm."],
      ["LambdaAllAtOnce", "Rolled back at 100%", "Every request reached the bad version before the alarm."]
    ]),
    'aws-147-root-cause-analysis': scenarios("Signal to first cause", "Evidence", [
      ["Stack events: 5 failures, first is ConversationsTable UPDATE_FAILED", "Read ConversationsTable's reason", "Later failures say resource update cancelled."],
      ["Trace: Bedrock InvokeModel ThrottlingException, 2.1 s of 2.4 s", "Model quota throttling", "Retries against the model quota consume the time, not handler code."],
      ["Logs: 120 AccessDeniedException after the 14:00 model switch", "Role lacks the new model ARN", "Errors start with the release and share one type."]
    ]),
    'aws-148-observability-and-alerts': scenarios("Signal design", "Need during an incident", [
      ["Track token spend per model", "EMF metrics InputTokens and OutputTokens by ModelId", "Extracted from logs without a synchronous metric API call."],
      ["Find /ask traces for one tenant", "X-Ray annotation tenant", "Annotations are indexed; metadata is not searchable."],
      ["Model server still loading weights", "Fail readiness, pass liveness", "It should not get traffic, and a restart would never let it finish."],
      ["Page only on sustained errors", "Alarm with 3 of 5 datapoints", "One spike does not page; a sustained problem does."]
    ]),
    'aws-149-performance-and-readiness-capstone': scenarios("Tuning decision", "Measurement", [
      ["200 questions/s at 0.3 s average", "About 60 concurrent executions", "Concurrency is roughly rate times duration."],
      ["1024 MB meets 400 ms at lower GB-s than 512 MB", "Choose 1024 MB", "Duration fell faster than memory rose."],
      ["2,000 questions/day: $72 tokens vs $720 GPU per month", "On-demand tokens", "A dedicated GPU is paid for mostly idle hours at this traffic."],
      ["New Bedrock client per invocation", "Create clients outside the handler", "Warm invocations should reuse clients and connections."]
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
