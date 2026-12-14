# Operate Cloud Services with SLOs and Recovery Drills

> Turn a reliability promise into a user-visible measurement and a tested recovery decision.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Ship a Cloud Migration with Evidence Gates](../../64-migration-and-implementation-gates/)
**Time:** ~35 min

## Learning Objectives

- Distinguish hard constraints from preferences in operations excellence.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Measure a canary release of Bramble's retrieval and generation stack at the draft boundary. Count a timeout as a failed request and check citation quality on a separate sampled set. Rehearse rollback of the model and the compatible embedding/index version together; a healthy process returning stale policies is not a recovery.

A service level indicator (SLI) measures a user-facing outcome; a service level objective (SLO) is the target for that measure over a window. For an availability objective, define good events and eligible events. Decide how to count requests that time out before reaching the backend, health probes, client misuse, or intentional rate limiting. A dashboard can look healthy when its denominator excludes the very traffic the customer cares about. Gather evidence at the point closest to the user that can measure the chosen contract.

A 99.9% success SLO permits ten bad outcomes per ten thousand eligible events. Compare the ratio of observed bad outcomes to the allowed ratio to calculate burn rate. A fast-burn alert over both short and long windows prioritizes rapid sustained budget loss without paging for every isolated bad request. A slow-burn notification can create working-hours investigation. Check minimum traffic, missing time-series behavior, and alert delivery paths. CPU or queue throughput are useful diagnosis signals, but do not substitute for a customer-facing SLI.

Use Google Cloud Observability to correlate metrics, structured logs, traces and profiles, and set retention appropriate to data sensitivity. Metrics identify scope and timing; logs provide detail for specific requests; traces reveal distributed latency; profiles show where sampled execution spends resources. Start with a symptom and isolate the changed dependency, release, permission, or traffic profile before taking a disruptive action. Test that routing, credentials, and alert delivery for on-call responders still work when the primary system is impaired.

Roll out via a small canary and compare canary and baseline by version under comparable demand. Use enough events to make the comparison meaningful and define rollback or hold before adding traffic. A traffic rollback does not undo a destructive schema change, so use backward-compatible expand/contract changes and plan recovery separately. Decide how feature flag rollback, image rollback, and data restoration differ in time and reversibility. Give every runbook an owner, a triggering symptom, an escalation path and a verification command.

Availability during ordinary failure and disaster recovery are related but not interchangeable. A backup schedule is a claim about expected recovery point, not proof of restoration. Restore to an isolated environment and measure two intervals: from the latest recovered committed write to the disruption (compare to RPO), and from the disruption to a successful user journey (compare to RTO). Include integrity checks and dependency validation; a database being online does not mean the service can serve traffic. Run constrained failure exercises with abort criteria and review quality controls, capacity, security boundaries, and learning after each rehearsal.

## Work through the fixture

Apply the fixture to draft requests; record failures and citation quality independently. Keep the canary from expanding if HTTP success improves but approved-source citation quality falls.

The team has a monthly ceiling of **$5,200** and accepts at most **10** on the measured axis below. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Failed requests per 10,000 | Estimated monthly USD |
|---|---:|---:|
| Global release at once | 34 | $2,600 |
| Bounded canary and rollback | 8 | $4,300 |
| Parallel full production stacks | 3 | $6,200 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the requirement threshold and monthly budget independently. Predict which candidate is selected when the budget drops or when the requirement is relaxed. Compare each rejection to the table: the same option can fail two gates, and budget cannot compensate for a failed technical requirement.

```figure
google-65-reliability-and-operations
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options.

```bash
python3 certifications/google/lessons/65-reliability-and-operations/code/main.py
python3 certifications/google/lessons/65-reliability-and-operations/code/main.py --budget 2600
```

Calculate the error budget consumption for each fixture design if ten thousand requests form the observation window. Identify which alerts are appropriate for a controlled canary and which ones need an on-call page for sustained user impact. Explain how you would get a meaningful sample when actual traffic is low.

Try a copy of the fixture with a different monthly estimate or a different observed value. Describe what caused your change: new requirements, a better measurement, or a different price assumption. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/65-reliability-and-operations/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Use this decision and its evidence in the [architecture packet](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F66-cloud-architecture-packet-capstone&track=google-pca). Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/framework/reliability)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
