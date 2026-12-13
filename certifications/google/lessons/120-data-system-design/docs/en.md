# Design a Governed Data Platform

> Translate business requirements into a contract before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~55 minutes

## Learning Objectives

- Translate business requirements into a contract
- Isolate workload and reporting identities
- Separate recovery point from recovery time
- Plan for governed portability

## The Concept

A retail cooperative wants sales by region, but identifiable purchase records must stay in an approved geography. Separate raw events, curated facts, and broader aggregates. Write down what is allowed to leave the raw tier before choosing a service. A hash that consistently identifies a customer can still expose that customer's behavior across purchases. Ask whether an analyst can combine the output with a second table to reidentify people. Name the dataset owner who can approve a change in use or investigate a policy violation.

### Trace the boundaries

Draw the path from arrival through staging, processing, query results, backups, and logs. Google Cloud service locations, organization policy constraints, and replication controls address related but not identical concerns. A regional dataset does not prove that another process cannot export it elsewhere. Check which services support resource-location policy and inspect where the workers, sinks, and backups are created. Give a production pipeline a dedicated writer identity scoped to its source and destination. A reporting reader generally needs the curated interface rather than a raw-table grant. List inherited grants and test with the intended principal. Separate production from development and use generated rows for tests.

Encryption at rest does not stop a principal with legitimate query access from reading plaintext. Customer-managed keys can give the organization control of access and lifecycle. Record the key's location and who may rotate or disable it, then test whether the intended recovery environment can still decrypt the backup. Limit rows and columns separately: a consumer allowed to see a regional market need not see every field for that market. A view that drops email does not help if the same principal can read the source. Include a negative test for unintended direct source access.

### Design for loss and availability

Record the recovery point objective (RPO), the maximum lost history, and the recovery time objective (RTO), the maximum time to restore an agreed level of service. A replica can improve availability yet quickly propagate a bad delete. Restore a known clean version to isolation, check actual data loss, reconcile counts and totals, and test when the consumer can query fresh enough data. Store the cutoff and finish timestamps independently. A passed backup job indicates that a copy was made, not that a restoration meets the contract.

Choose the consistency requirement at each boundary. An order service may need atomic updates across several related rows. Reporting can often tolerate eventual ingestion if users know which completed partitions they can query. Define a freshness indicator such as the share of expected hourly partitions available by their deadline. That indicator says more about the product than the uptime of a component. For a migration or provider exit, consider portable snapshots and track which SQL functions, IAM rules, catalog fields, and runbooks still need translation.

The design fixture encodes one approved location, exact grants for two identities, and two distinct rehearsal thresholds. Its synthetic labels are not Google Cloud location rules. It does not try to infer inherited IAM or legal compliance. Treat it as a short contract you can annotate with the production evidence it would need.

## Interactive Lab

```figure
google-120-data-system-design
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Move raw data outside the approved region, then restore the region and grant the reader access to raw rows. Finally, exceed the measured recovery time without exceeding tolerated loss.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/design.json`](../outputs/design.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/120-data-system-design/code/main.py
python3 -m unittest discover -s certifications/google/lessons/120-data-system-design/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/bigquery/docs/access-control)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
