# Ship a Cloud Migration with Evidence Gates

> Validate workloads and data independently, then promote only when both migration and rollback evidence meet the gate.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Optimize Cloud Processes and Unit Economics](../../63-process-optimization-and-cost/)
**Time:** ~35 min

## Learning Objectives

- Distinguish hard constraints from preferences in implementation.
- Explain trade-offs among the options using concrete evidence.
- Run a deterministic decision exercise and defend its result.
- Identify when new information changes or invalidates a decision.

## Reason through the design

Migrate Bramble's policy index by rebuilding from versioned source documents. Replay additions and withdrawals, compare old and new results with a fixed query set, and keep the old read path available until the cutoff. Agree who owns the source of truth, how to prevent a rollback from reviving withdrawn text, and when to route staff back to manual search.

A migration implementation plan converts architecture into an ordered sequence with accountable owners, evidence, and stop conditions. Inventory application dependencies, identity calls, scheduled jobs, egress, and client versions. Workloads that appear independent may share an address allowlist or nightly export. Start with a slice small enough to roll back. Specify the authority for writes in each phase, the consumer contract, and what evidence is required to advance. Set review gates before the cutover window, not while the team is on a deadline.

Data migration needs evidence beyond a green transfer job. Use counts by meaningful partitions, checksums or field-level reconciliation where appropriate, and comparisons of business invariants. Track replication lag before freezing writes; verify that the destination can handle representative load and errors. A rollback after new writes were accepted needs a reconciled replay, a reverse path, or explicit reconciliation ownership. Write down a rollback deadline because a plan that takes hours can be useless when the business has minutes.

Manage API compatibility before swapping backends. Add compatible fields first, tolerate old clients, measure use of deprecated fields and roll consumers forward before removal. An API gateway such as Apigee can help manage API policies and exposure, but the application still owns domain-level authorization and compatibility. Use idempotency keys for operations that clients can retry; bound retry attempts, use backoff and jitter, and verify behavior at the real timeout boundary. Validate access with positive and negative tests rather than treating a successful happy path as coverage.

Use Terraform plans for reviewable infrastructure changes, protect state, and apply one approved change through an environment-scoped identity. Cloud Shell and SDK tools such as gcloud and bq help inspect and automate resources; named target projects matter as much as the command itself. Use versioned client libraries instead of fragile output scraping. A cloud emulator can run local integration tests without credentials, but it is not proof of production IAM, quotas, location policy, or latency. Follow local tests with bounded, explicitly authorized staging tests when real infrastructure is needed.

Use different tests to establish different claims: unit tests for transformations, integration tests for service contracts, load tests for saturation behavior, and a rehearsal for timing, operator handoffs and rollback. Pin the release artifact so the staged and promoted versions are the same bits. Gemini Cloud Assist can help inspect a design or explain telemetry; validate suggestions against evidence before acting. Record who approved the release, which checks passed, and which limitation remains. Preserve the evidence next to the release, not only in a chat transcript.

## Work through the fixture

Treat unreconciled records as mismatched document versions or missing withdrawals in the new index. List the synthetic queries you would replay before promotion and how to prevent withdrawn passages from reappearing on rollback.

The team has a monthly ceiling of **$4,800** and accepts at most **0** on the measured axis below. Treat both ceilings as inclusive. These are synthetic observations, not product limits, pricing quotes, or reliability guarantees.

| Candidate | Unreconciled records | Estimated monthly USD |
|---|---:|---:|
| Immediate write cutover | 42 | $1,900 |
| Replication and reconciliation | 0 | $3,900 |
| Multi-month dual operation | 0 | $6,900 |

First eliminate an option that misses either ceiling. Then compare the monthly cost of the options left. The cheapest design overall is not a candidate if it misses the measured requirement. The best result on the measured axis cannot win if it exceeds the budget. If nothing qualifies, return the conflict to the people who own the requirements rather than silently treating one constraint as optional. If an estimate lands exactly on a limit, record that there is no headroom and ask for a sensitivity check before production approval.

## Interactive Lab

Move the requirement threshold and monthly budget independently. Predict which candidate is selected when the budget drops or when the requirement is relaxed. Compare each rejection to the table: the same option can fail two gates, and budget cannot compensate for a failed technical requirement.

```figure
google-64-migration-and-implementation-gates
```

## Practice Lab

Run the fixture without credentials. The Python model reports each rejection and selects the least expensive design among the remaining options.

```bash
python3 certifications/google/lessons/64-migration-and-implementation-gates/code/main.py
python3 certifications/google/lessons/64-migration-and-implementation-gates/code/main.py --budget 1900
```

Split record mismatches by missing writes and field-level differences; they may imply different remediation owners. Specify how you would prove there are zero mismatches after freezing writes. Write rollback as a series of steps with who owns the write path on both sides of the routing change.

Try a copy of the fixture with a different monthly estimate or a different observed value. Describe what caused your change: new requirements, a better measurement, or a different price assumption. Distinguish those possibilities in your decision record. Keep your working copy outside the reference output so another learner can reproduce the baseline unchanged. No cloud project is created, and no API calls, costs, or teardown are required.

## Shipped Artifact

`outputs/decision.json` contains the worked case used by the CLI and its tests. It encodes the candidates, observations, monthly estimates, and both decision limits. Capture the evidence behind every number in your own design; the reference values are deliberately synthetic so that a result does not depend on an account, location, or time of day.

## Verify It

```bash
python3 -m unittest discover -s certifications/google/lessons/64-migration-and-implementation-gates/code/tests -v
```

Independently verify a rejected design by checking both bounds by hand, and confirm an option on a bound is accepted. Record which evidence would need revalidation if the workload or design changed. The tests establish the simulator's behavior, not a cloud service's behavior.

## Capstone Connection

Use this decision and its evidence in the [architecture packet](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F66-cloud-architecture-packet-capstone&track=google-pca). Use the [original AEFS casebook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/PCA_CASEBOOK.md) to practice with a different business context.

## Official Sources

- [Professional Cloud Architect Standard Exam Guide](https://services.google.com/fh/files/misc/professional_cloud_architect_exam_guide_english.pdf)
- [Google Cloud documentation](https://docs.cloud.google.com/architecture/migration-to-google-cloud-getting-started)

AEFS is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google and does not issue Google credentials.
