# Professional Cloud Architect practice casebook

These two fictional scenarios are original AEFS study material, not Google's
case studies or reconstructions of exam questions. In the full mock, each
case appears in seven questions. The relevant facts are repeated in the
question, so you can take the timed mock without another tab.

## Case A: Alder Cold Chain

Alder delivers temperature-sensitive food across two approved EU regions.
Dispatchers use a legacy relational database in a warehouse; customers read
shipment status from a public API. Tracking is a read-heavy workload with
seasonal bursts, and warehouse scanners may disconnect for up to ten minutes.
Inventory updates must not be duplicated when scanners reconnect. The business
wants a phased migration, no lost acknowledged writes at planned cutover,
and a rollback strategy that accounts for new writes. The approval board
must see evidence before authorizing a new system of record. Keep source
telemetry, transaction records, and their backups in approved locations.

Alder also pilots an excursion-risk model trained on scanner telemetry. The model
routes high-risk shipments to a dispatcher for review; it cannot update shipment
status. Keep labeled telemetry and model artifacts in approved locations, measure
missed excursions on held-out shipments, and switch to existing temperature
threshold alerts when inference is unavailable. Customer tracking must not wait
on the model.

- **Business outcome:** More shipments traceable without calling dispatch.
- **Service constraints:** p95 tracking latency under 200 ms and 99.9% successful
  eligible tracking requests over 30 days. Regional disruption allows 60
  minutes to recover and at most 15 minutes of data loss; planned migration
  cutover must reconcile all acknowledged writes.
- **Design choices:** Reuse the database engine during the first migration
  wave. Keep analytics off the tracking request path. Evaluate independent
  routing paths and decide how to replay scanner events.
- **Budget:** USD 7,500/month at the forecast load. Include replica capacity,
  connectivity and transfer, logging, operations and storage growth. A
  backup-only option tested at 110 minutes, a warm standby at 44 minutes, and
  an active-active design at 20 minutes. The figures are fixture observations,
  not claims about products.
- **Ownership:** Dispatch owns data reconciliation; SRE owns reliability;
  the privacy team approves data locations and access evidence.

Review question: Are the expected loss during an unplanned region failure and
the accepted loss during a planned cutover the same? Identify the write authority
in each phase and the measurements you would require to approve promotion.

## Case B: Bramble Transit

Bramble runs a public bus cooperative. Service agents draft rider responses
using a manual policy search. A pilot will ground draft answers in approved
policy documents; only staff can approve and send a reply. The operations
manual and incident reports have different access policies. Most riders'
questions concern current fares or detours. There is no requirement to train
a new model for the pilot. Incident reports can contain sensitive details and
must not go into the pilot's index, prompts or development logs.

- **Business outcome:** Reduce median time to prepare a correct, policy-backed
  draft by 25%, measured against the current workflow on comparable tickets.
- **Quality floor:** At least 95% of sampled drafts cite a current approved
  source that actually supports the answer. Withdrawn policies must stop
  appearing in drafts within 15 minutes. If retrieval cannot provide trusted
  evidence, route to manual review.
- **Design choices:** Compare managed retrieval against custom training; keep
  the first experiment reversible. Track source versions, permissions, citations
  and approval events without copying rider identifiers into debug logs.
- **Budget:** USD 5,500/month at forecast traffic, including retrieval, inference,
  evaluation, review time and support. Measure cost per eligible approved draft
  rather than displaying model cost alone.
- **Ownership:** Policy owners publish and withdraw documents; the security team
  reviews access controls; rider services owns quality review and fallback.

Review question: What evidence rules out an unauthorized source, even if the
draft text does not quote it? Decide what happens to cache entries, logs and
review queues when a policy is withdrawn.
