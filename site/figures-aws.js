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
    'aws-100-architecture-decisions': scenarios("Architecture Decisions", "Fixture inputs", [
      ["zones=2, resident=True, managed=True", "Accept", "State the failure scope in zones before choosing a product."],
      ["zones=1, resident=True, managed=True", "Reject", "State the failure scope in zones before choosing a product."],
      ["zones=3, resident=False, managed=True", "Reject", "State the failure scope in zones before choosing a product."]
    ]),
    'aws-101-federation-and-roles': scenarios("Federation and Roles", "Fixture inputs", [
      ["trusted=True, action_allowed=True, denied=False, remaining_minutes=15", "Accept", "The fixture treats authorization inputs as already evaluated; AWS policy evaluation is more nuanced."],
      ["trusted=False, action_allowed=True, denied=False, remaining_minutes=15", "Reject", "The fixture treats authorization inputs as already evaluated; AWS policy evaluation is more nuanced."],
      ["trusted=True, action_allowed=False, denied=False, remaining_minutes=15", "Reject", "The fixture treats authorization inputs as already evaluated; AWS policy evaluation is more nuanced."]
    ]),
    'aws-102-private-network-paths': scenarios("Private Network Paths", "Fixture inputs", [
      ["route=True, request_acl=True, reply_acl=True, security_group=True", "Accept", "The stateful group flag admits the initiating flow, while both stateless ACL directions must be allowed."],
      ["route=False, request_acl=True, reply_acl=True, security_group=True", "Reject", "The stateful group flag admits the initiating flow, while both stateless ACL directions must be allowed."],
      ["route=True, request_acl=True, reply_acl=False, security_group=True", "Reject", "The stateful group flag admits the initiating flow, while both stateless ACL directions must be allowed."]
    ]),
    'aws-103-data-and-key-controls': scenarios("Data and Key Controls", "Fixture inputs", [
      ["https=True, object_read=True, key_decrypt=True, public_policy=False", "Accept", "The workload requires encryption in transit, an authorized decrypt, and no public access."],
      ["https=True, object_read=True, key_decrypt=False, public_policy=False", "Reject", "The workload requires encryption in transit, an authorized decrypt, and no public access."],
      ["https=False, object_read=True, key_decrypt=True, public_policy=False", "Reject", "The workload requires encryption in transit, an authorized decrypt, and no public access."]
    ]),
    'aws-104-ingress-and-edge-protection': scenarios("Ingress and Edge Protection", "Fixture inputs", [
      ["viewer_tls=True, origin_locked=True, waf_observed=True, healthy=True", "Accept", "A green origin health check cannot establish that edge filtering is unavoidable."],
      ["viewer_tls=True, origin_locked=False, waf_observed=True, healthy=True", "Reject", "A green origin health check cannot establish that edge filtering is unavoidable."],
      ["viewer_tls=True, origin_locked=True, waf_observed=False, healthy=True", "Reject", "A green origin health check cannot establish that edge filtering is unavoidable."]
    ]),
    'aws-105-queues-events-and-workflows': scenarios("Queues, Events, and Workflows", "Fixture inputs", [
      ["visibility_s=61, processing_s=60, idempotent=True, delete_after_write=True", "Accept", "A timeout longer than one observed attempt is a fixture requirement, not an exactly-once guarantee."],
      ["visibility_s=60, processing_s=60, idempotent=True, delete_after_write=True", "Reject", "A timeout longer than one observed attempt is a fixture requirement, not an exactly-once guarantee."],
      ["visibility_s=30, processing_s=60, idempotent=True, delete_after_write=True", "Reject", "A timeout longer than one observed attempt is a fixture requirement, not an exactly-once guarantee."]
    ]),
    'aws-106-multi-az-availability': scenarios("Multi-AZ Availability", "Fixture inputs", [
      ["zone_a_replicas=2, zone_b_replicas=2, needed=2, writer_failover=True", "Accept", "The smaller surviving zone determines the worst-case capacity in this two-zone model."],
      ["zone_a_replicas=2, zone_b_replicas=1, needed=2, writer_failover=True", "Reject", "The smaller surviving zone determines the worst-case capacity in this two-zone model."],
      ["zone_a_replicas=1, zone_b_replicas=2, needed=2, writer_failover=True", "Reject", "The smaller surviving zone determines the worst-case capacity in this two-zone model."]
    ]),
    'aws-107-backup-and-disaster-recovery': scenarios("Backup and Disaster Recovery", "Fixture inputs", [
      ["loss_min=15, restore_min=60, rpo=15, rto=60, restore_verified=True", "Accept", "Meeting one objective does not offset exceeding the other."],
      ["loss_min=16, restore_min=55, rpo=15, rto=60, restore_verified=True", "Reject", "Meeting one objective does not offset exceeding the other."],
      ["loss_min=4, restore_min=61, rpo=15, rto=60, restore_verified=True", "Reject", "Meeting one objective does not offset exceeding the other."]
    ]),
    'aws-108-scaling-and-load-distribution': scenarios("Scaling and Load Distribution", "Fixture inputs", [
      ["backlog=80, seconds_per_item=5, deadline_s=100, max_workers=4", "Accept", "The ideal drain bound assumes parallel work, no new items, and no downstream saturation."],
      ["backlog=81, seconds_per_item=5, deadline_s=100, max_workers=4", "Reject", "The ideal drain bound assumes parallel work, no new items, and no downstream saturation."],
      ["backlog=120, seconds_per_item=5, deadline_s=100, max_workers=6", "Accept", "The ideal drain bound assumes parallel work, no new items, and no downstream saturation."]
    ]),
    'aws-109-storage-access-patterns': scenarios("Storage Access Patterns", "Fixture inputs", [
      ["horizon_s=1, bytes_per_io=4194304, operations=64, limit_iops=100, limit_mib_s=256", "Accept", "The idealized budget treats operations and byte throughput as two independent ceilings."],
      ["horizon_s=1, bytes_per_io=4194304, operations=65, limit_iops=100, limit_mib_s=256", "Reject", "The idealized budget treats operations and byte throughput as two independent ceilings."],
      ["horizon_s=1, bytes_per_io=4096, operations=101, limit_iops=100, limit_mib_s=256", "Reject", "The idealized budget treats operations and byte throughput as two independent ceilings."]
    ]),
    'aws-110-elastic-compute': scenarios("Elastic Compute", "Fixture inputs", [
      ["burst=12, account_free=16, reserved=12, warm=10, max_cold=2", "Accept", "The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast."],
      ["burst=13, account_free=16, reserved=12, warm=10, max_cold=3", "Reject", "The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast."],
      ["burst=12, account_free=11, reserved=12, warm=10, max_cold=2", "Reject", "The decisions use synthetic available capacity and warm slots, not a Lambda concurrency forecast."]
    ]),
    'aws-111-relational-data-performance': scenarios("Relational Data Performance", "Fixture inputs", [
      ["write_connections=12, read_connections=50, pool_limit=20, replica=True, strict_reads=False", "Accept", "Replica reads can relieve the writer only when the workload tolerates replica lag."],
      ["write_connections=12, read_connections=50, pool_limit=20, replica=True, strict_reads=True", "Reject", "Replica reads can relieve the writer only when the workload tolerates replica lag."],
      ["write_connections=12, read_connections=50, pool_limit=20, replica=False, strict_reads=False", "Reject", "Replica reads can relieve the writer only when the workload tolerates replica lag."]
    ]),
    'aws-112-key-value-and-cache': scenarios("Key-Value Stores and Caches", "Fixture inputs", [
      ["total_writes=400, hot_share_percent=20, partitions=5, per_partition_max=100", "Accept", "This conservative teaching bound is not the real DynamoDB partition allocator."],
      ["total_writes=400, hot_share_percent=40, partitions=5, per_partition_max=100", "Reject", "This conservative teaching bound is not the real DynamoDB partition allocator."],
      ["total_writes=400, hot_share_percent=10, partitions=2, per_partition_max=100", "Reject", "This conservative teaching bound is not the real DynamoDB partition allocator."]
    ]),
    'aws-113-regional-and-global-networking': scenarios("Regional and Global Networking", "Fixture inputs", [
      ["requires_cache=True, requires_static_ip=False, tls=True, cache=True, static_ip=False", "Accept", "Flags describe observed capabilities for one candidate, rather than implying one service supplies both."],
      ["requires_cache=True, requires_static_ip=False, tls=True, cache=False, static_ip=True", "Reject", "Flags describe observed capabilities for one candidate, rather than implying one service supplies both."],
      ["requires_cache=False, requires_static_ip=True, tls=True, cache=False, static_ip=True", "Accept", "Flags describe observed capabilities for one candidate, rather than implying one service supplies both."]
    ]),
    'aws-114-ingestion-and-transformation': scenarios("Ingestion and Transformation", "Fixture inputs", [
      ["retention_h=24, outage_h=10, catchup_h=14, can_replay=True", "Accept", "The lab uses a deliberately conservative replay window that covers the outage and catch-up."],
      ["retention_h=24, outage_h=11, catchup_h=14, can_replay=True", "Reject", "The lab uses a deliberately conservative replay window that covers the outage and catch-up."],
      ["retention_h=24, outage_h=10, catchup_h=14, can_replay=False", "Reject", "The lab uses a deliberately conservative replay window that covers the outage and catch-up."]
    ]),
    'aws-115-storage-lifecycle-economics': scenarios("Storage Lifecycle Economics", "Fixture inputs", [
      ["storage=40, retrieval=25, requests=4, early_delete=0, budget=70, restore_min=1, deadline_min=2", "Accept", "All prices are fixture integers in cents and the result is not an AWS quote."],
      ["storage=40, retrieval=25, requests=4, early_delete=5, budget=70, restore_min=1, deadline_min=2", "Reject", "All prices are fixture integers in cents and the result is not an AWS quote."],
      ["storage=20, retrieval=5, requests=1, early_delete=0, budget=70, restore_min=3, deadline_min=2", "Reject", "All prices are fixture integers in cents and the result is not an AWS quote."]
    ]),
    'aws-116-compute-purchasing': scenarios("Compute Purchasing", "Fixture inputs", [
      ["fixed_spend=60, variable_spend=40, ceiling=100, spot_fraction=25, interruptible=True", "Accept", "This workload-level rule models interruption acceptance, not fleet diversification."],
      ["fixed_spend=60, variable_spend=41, ceiling=100, spot_fraction=25, interruptible=True", "Reject", "This workload-level rule models interruption acceptance, not fleet diversification."],
      ["fixed_spend=60, variable_spend=40, ceiling=100, spot_fraction=25, interruptible=False", "Reject", "This workload-level rule models interruption acceptance, not fleet diversification."]
    ]),
    'aws-117-database-cost-models': scenarios("Database Cost Models", "Fixture inputs", [
      ["base_cost=50, requests=10, unit_cost=3, io_cost=20, ceiling=100", "Accept", "A simulated request already represents billing units, not one universal AWS API-call rate."],
      ["base_cost=50, requests=11, unit_cost=3, io_cost=20, ceiling=100", "Reject", "A simulated request already represents billing units, not one universal AWS API-call rate."],
      ["base_cost=75, requests=0, unit_cost=3, io_cost=20, ceiling=100", "Accept", "A simulated request already represents billing units, not one universal AWS API-call rate."]
    ]),
    'aws-118-network-cost-models': scenarios("Network Cost Models", "Fixture inputs", [
      ["fixed=100, regional_gb=10, regional_rate=2, nat_gb=20, nat_rate=4, ceiling=200", "Accept", "Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB."],
      ["fixed=100, regional_gb=11, regional_rate=2, nat_gb=20, nat_rate=4, ceiling=200", "Reject", "Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB."],
      ["fixed=100, regional_gb=10, regional_rate=2, nat_gb=21, nat_rate=4, ceiling=200", "Reject", "Fixture bytes go on every billed leg they traverse; rates are illustrative cents per GB."]
    ]),
    'aws-119-observability-and-budget-guardrails': scenarios("Observability and Budget Guardrails", "Fixture inputs", [
      ["projected=85, ceiling=100, alarm_received=True, budget_received=True, ttl_hours=2", "Accept", "A timely notification is evidence of routing, not a substitute for the local spend gate."],
      ["projected=101, ceiling=100, alarm_received=True, budget_received=True, ttl_hours=2", "Reject", "A timely notification is evidence of routing, not a substitute for the local spend gate."],
      ["projected=85, ceiling=100, alarm_received=False, budget_received=True, ttl_hours=2", "Reject", "A timely notification is evidence of routing, not a substitute for the local spend gate."]
    ]),
    'aws-120-architecture-tradeoff-review': scenarios("Architecture Trade-off Review", "Fixture inputs", [
      ["zones=2, loss_min=15, restore_min=60, cost=100, managed=True", "Accept", "These numbers are a stakeholder's fixture limits, not default AWS architecture goals."],
      ["zones=1, loss_min=1, restore_min=5, cost=60, managed=True", "Reject", "These numbers are a stakeholder's fixture limits, not default AWS architecture goals."],
      ["zones=2, loss_min=16, restore_min=55, cost=80, managed=True", "Reject", "These numbers are a stakeholder's fixture limits, not default AWS architecture goals."]
    ]),
    'aws-121-mcp-service-capstone': scenarios("MCP Service Capstone", "Fixture inputs", [
      ["iam=True, errors_alarm=True, budget=True, tool_ok=True, deleted=True", "Accept", "A successful tool response does not demonstrate a successful lifecycle."],
      ["iam=False, errors_alarm=True, budget=True, tool_ok=True, deleted=True", "Reject", "A successful tool response does not demonstrate a successful lifecycle."],
      ["iam=True, errors_alarm=False, budget=True, tool_ok=True, deleted=True", "Reject", "A successful tool response does not demonstrate a successful lifecycle."]
    ])
  });
})();
