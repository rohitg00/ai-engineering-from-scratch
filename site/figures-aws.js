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
