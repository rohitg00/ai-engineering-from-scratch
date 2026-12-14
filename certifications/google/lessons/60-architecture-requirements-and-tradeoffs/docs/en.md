# Turn Cloud Requirements into Architecture Decisions

> Rule out architectures that violate a hard requirement before comparing costs or operational preferences.

**Type:** Learn
**Languages:** Python
**Prerequisites:** None; Google Cloud fundamentals recommended
**Time:** ~35 min

## Learning Objectives

- Distinguish hard constraints from preferences in design and planning.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Alder Cold Chain is moving a parcel tracking system while piloting a model that flags temperature excursions for dispatch. Write separate success criteria for customer tracking and the pilot: tracking must continue when inference is down, while model misses and false alerts belong in a separate evaluation. Bramble Transit uses the same discipline for policy-backed drafts.

Architecture starts with a business outcome. For Alder, the existing tracking path still needs to tell customers where a package is during regional disruption. Compare that hard requirement with the optional excursion alert, which can safely degrade to a rule-based threshold. That does not imply that every internal dashboard must have the same availability target as the customer tracking API. Ask which user journey creates loss, under what traffic and failure conditions, and what loss the business can absorb. Document the answer as a measurable requirement and ask its owner to sign off. A requirement without an owner will be hard to renegotiate when the cost estimate changes.

Separate functional requirements (look up a parcel and return its latest status) from quality attributes (return within 200 ms at p95 under 4,000 requests per second) and boundaries (do not export shipment records outside approved locations). Ask which commitments are hard constraints, which are targets, and which are simply preferences. Capture both a recovery time objective (RTO), the tolerated time to restore service, and a recovery point objective (RPO), the tolerated amount of data loss expressed in time. Low RTO is not proof of low RPO.

Use the Well-Architected Framework as a review checklist: operational excellence, security, reliability, performance optimization, cost optimization, and sustainability. Start by comparing build, buy, modify, and retire choices. In a decision record, capture the requirement, options, selected design, reason for declining each plausible alternative, decision owner, and evidence that would justify reopening it. Traffic growth can change a decision without invalidating the original reasoning. A managed service can lower toil while increasing migration, location, integration, or portability constraints.

For stateless HTTP containers, compare Cloud Run's managed request-driven runtime with GKE where Kubernetes primitives or cluster-level control are required, and Compute Engine where guest OS control is non-negotiable. Compare Cloud Storage for objects, Cloud SQL for relational compatibility, Spanner for distributed relational workloads that justify the cost and design, and BigQuery for analytical rather than request-path transactional queries. Compare latency and failure behavior across client, network, data store, and downstream dependencies; a fast service cannot rescue a slow synchronous chain.

Migration is a separate decision. Start with discovery and dependency mapping, divide workloads into waves, and assign cutover and rollback criteria before changing routing. Test application behavior against the destination using representative workloads. Confirm license and egress assumptions in the new topology. A pilot that preserves the legacy write path can test read parity, but once a new system accepts writes the rollback plan must address reconciliation, not just DNS. Future improvements should be tied to a trigger such as saturation, an approaching quota, changed policy, or higher operational burden.

## Work through the fixture

Treat the fixture's recovery result as readiness evidence for tracking and rule-based alerts. Write a different acceptance gate for the shadow model using excursion recall and false alerts per shift.

The team has a monthly ceiling of **$6,500** and accepts at most **45** on the measured axis below. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Recovery time (min) | Estimated monthly USD |
|---|---:|---:|
| Restore from backup | 90 | $3,200 |
| Warm standby | 35 | $4,800 |
| Active-active | 10 | $9,300 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the requirement threshold and monthly budget independently. Predict which candidate is selected when the budget drops or when the requirement is relaxed. Compare each rejection to the table: the same option can fail two gates, and budget cannot compensate for a failed technical requirement.

```figure
google-60-architecture-requirements-and-tradeoffs
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options.

```bash
python3 certifications/google/lessons/60-architecture-requirements-and-tradeoffs/code/main.py
python3 certifications/google/lessons/60-architecture-requirements-and-tradeoffs/code/main.py --budget 3200
```

Write one ADR defending the standby option. Pay particular attention to false confidence: the test records service restoration time, not the gap from the latest recovered committed write to the disruption. Give the operations team a separate quantitative RPO gate and name the measurement that would show an approved region still serves correct tracking results.

Try a copy of the fixture with a different monthly estimate or a different observed value. Describe what caused your change: new requirements, a better measurement, or a different price assumption. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/60-architecture-requirements-and-tradeoffs/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Use this decision and its evidence in the [architecture packet](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F66-cloud-architecture-packet-capstone&track=google-pca). Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/framework)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
