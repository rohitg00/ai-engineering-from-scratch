# Storage, Lakehouse, and Database Boundaries

> A nightly ETL job cannot enforce a synchronous inventory write constraint.

**Type:** Build
**Languages:** Python
**Prerequisites:** 151-event-driven-and-container-platforms
**Time:** ~45 minutes

## Learning Objectives

- Separate transactional state from reporting state
- Measure write latency without overlooking state correctness
- Quantify reservation write p99 in ms for the retail inventory scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Kestrel Market

Stores need an authoritative inventory reservation and analysts need independent historical scans. An early design uses a daily export as the ordering database, then asks a dashboard refresh to prevent oversells.

## Design the Decision

Start from access patterns and correctness. DynamoDB supports key-oriented access and conditional writes for a modeled reservation; design partition keys around traffic, not a single busiest tenant. Aurora fits relational transactions and query patterns where referential constraints and existing SQL matter. Do not confuse a read replica with the writer or assume replicas have read-after-write consistency for the latest reservations. Keep a durable data handoff so analytics can be delayed without affecting writes.

Use S3 objects for a versioned analytical dataset. A catalog describes tables; Lake Formation can govern supported analytical access, while query engines still need compatible permissions and underlying storage access. Iceberg can provide table snapshots for consumers that must reproduce analysis against a known dataset version. Glue jobs can transform records and Athena can query data in place. Distinguish a useful analytic snapshot from an operational restore point, and measure source lag, transform delay and publish time separately. Consider a file protocol only where clients actually depend on shared file semantics, not for a new object-native pipeline.

The design review checks 1.5 Design data, storage, and database architectures. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **reservation write p99 in ms** against the **maximum reservation latency**. Its ordinary observation is 75; compare it with 55 and 130. These are synthetic observations, not AWS prices, defaults, or measured guarantees. A nightly ETL job cannot enforce a synchronous inventory write constraint. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Race two reservations against one item and publish a delayed snapshot; verify that the authoritative count and reproducible report can both be explained. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-155-storage-data-and-database-boundaries
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `requests`, `slow_writes`, `bad_reservations`. The fixture counts writes above 75 ms and rejects wrong reservations even when latency passes. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(100, 2, 0)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Kestrel Market, race two reservations against one item and publish a delayed snapshot; verify that the authoritative count and reproducible report can both be explained. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Access pattern and consistency matrix for inventory](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/155-storage-data-and-database-boundaries/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Write invariant and conflict resolution**, **Analytics snapshot identity**, and **Partition choices and acceptable lag**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Attach the authoritative write invariant, consistency requirement, and report snapshot reference. Report reproducibility is distinct from transaction durability. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
