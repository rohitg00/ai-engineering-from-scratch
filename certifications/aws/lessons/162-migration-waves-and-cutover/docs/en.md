# Migration Waves and Cutover

> A healthy endpoint alone cannot establish catalog freshness or safe reversal.

**Type:** Build
**Languages:** Python
**Prerequisites:** 154-hybrid-connectivity-and-transit, 155-storage-data-and-database-boundaries
**Time:** ~45 minutes

## Learning Objectives

- Sequence dependencies and migration waves
- Distinguish preparation from post-write rollback
- Quantify CDC lag in seconds for the model-serving fleet cutover scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Morrow Library

Morrow Library is moving its document assistant from a private GPU fleet to AWS. Chat clients require the query API, the inference fleet needs pinned weights, and the knowledge catalog still receives updates from two old ingestion clients.

## Design the Decision

Discover dependencies using traffic evidence, configuration and interviews. Group workloads into waves that preserve required dependency order. Rehost workloads with minimal application change; evaluate AWS Transform MGN (formerly Application Migration Service) for rehosting rather than assuming every migration needs a rewrite. Replatform when a managed substrate removes operational work while preserving behavior. Incrementally refactor a bounded slice using a strangler pattern when seams and rollback are known. A cloud VM that passes boot checks has not proved a completed migration.

Use AWS DMS for supported data replication patterns and DataSync for supported file or object movement; assess endpoint compatibility and validation independently. For a database migration, establish initial copy completeness, monitor CDC lag, freeze or coordinate writes, reconcile counts and key business records, then move the traffic path. After the target accepts writes, reversing DNS alone can lose new changes. Use a named cutover authority, objective go/no-go signals and a defensible reverse-data plan. Measure client behavior during DNS change rather than assuming a TTL is an upper bound for every client.

The design review checks 4.1 Design migration strategies by using AWS frameworks. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain4.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **CDC lag in seconds** against the **maximum lag at the cutover gate**. Its ordinary observation is 30; compare it with 12 and 75. These are synthetic observations, not AWS prices, defaults, or measured guarantees. A healthy endpoint alone cannot establish catalog freshness or safe reversal. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Hold promotion on stalled catalog replication, replay a known RAG query against both versions and show what must reconcile before reverting a target that accepted writes. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-162-migration-waves-and-cutover
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “knowledge catalog lag blocks promotion”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `lag_seconds`, `max_lag`, `mismatches`, `writes_frozen`. This models the final readiness checkpoint under a source write freeze; it is not a reverse-migration algorithm. Keep each input in its stated unit; none refers to a live account. The demo compares three model-serving fleet cutover cases: model cutover gate passes; catalog caught up before cutover; knowledge catalog lag blocks promotion. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 30, 1, 1)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Morrow Library, hold promotion on stalled catalog replication, replay a known RAG query against both versions and show what must reconcile before reverting a target that accepted writes. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Model-serving fleet cutover worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/162-migration-waves-and-cutover/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **GPU capacity, weights, index and client dependencies**, **Catalog replication, citation parity and write freeze**, and **Rollback procedure before and after target writes**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Include a dependency map, validated wave sequence, freeze authority and a post-promotion reversal plan. State who owns reconciliation after new writes. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
