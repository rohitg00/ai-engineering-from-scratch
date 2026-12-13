# Plan and Deploy Storage and Data Services

> Choose data services from access patterns and prove how data will land and recover.

**Type:** Build
**Languages:** Python
**Prerequisites:** [40](../../40-projects-billing-and-quotas/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Match data access patterns to object, file, relational, document, analytics, and wide-column services
- Choose Cloud Storage classes from access and retention patterns
- Plan batch loading, event transport, and stream processing
- Check redundancy, restore evidence, and location compatibility

## The Concept

The policy assistant needs three different reads: fetch source documents by object key, scan evaluation runs by date, and look up semantically related policy chunks. Treat Cloud Storage as source storage and BigQuery as the evaluation warehouse; choose a vector search serving layer separately, with source IDs and versions so withdrawn chunks can be removed.

Classify the workload by access pattern before choosing a SKU. Cloud Storage stores objects, Filestore provides managed NFS, and managed Lustre fits supported parallel high-throughput file workloads. Cloud SQL fits conventional relational workloads; AlloyDB is a PostgreSQL-compatible option for demanding workloads, and Spanner fits horizontally scalable strongly consistent relational systems. Firestore serves documents, Bigtable serves high-throughput keyed access, BigQuery serves analytical scans, and Memorystore serves cached state.

Start with Standard for often-read objects; Nearline, Coldline, and Archive trade storage price for retrieval and minimum-duration costs. An export or staged load can use Cloud Storage; large migrations may need Storage Transfer Service. Pub/Sub and managed Kafka transport events; Dataflow processes them. Redundant placement is availability, not point-in-time recovery; a durable plan needs an independent recovery mechanism and a demonstrated restore.

The fixture models a staged BigQuery load with source and destination in the same configured location. Set the Cloud Storage class for the staged files and compare its minimum storage duration with the planned retention. Check the product's actual location rules for mixed regions and multi-regions before a real deployment.

## Design the ingest path before copying data

A retailer delivers nightly files and wants an hourly analytical query over recent sales. A separate API reads a single customer record on each request. Start with the pattern and latency expectations rather than forcing both to use the warehouse. For analytics, stage the files, validate schema and partition fields, and import into BigQuery. Keep an auditable job identifier and record counts across source and destination. For the API, establish whether the record is a document or joins several relational entities and choose a service that meets that access pattern.

A bulk import and a continuously consumed stream fail differently. A long-running batch job might reject an entire file because a column changed type. A streaming pipeline may have delivery retries or lag behind the producer. Track rejected records, handle retries intentionally, and avoid counting the same event more than once when the analytics result depends on unique records. Do not interpret a successfully submitted transfer as a completed load. Use the receiving job state and row-level checks, then confirm your expected data can be queried.

### Compare retention with recovery

Estimate a class using the read frequency, the length of time data remains, and the minimum storage duration. A compressed archive that will be inspected daily is different from audit evidence retained for an occasional request. Lifecycle transitions can be attractive when access declines over time, but validate how they interact with retention requirements and early deletion charges. For private data, choose who can inspect or restore it, and record the KMS permissions if using a customer-managed key.

Separate the consequences of an outage from an operator mistake. A secondary replica can keep an application available through a location outage, yet propagate a bad delete quickly. A retained backup may restore objects or a database to an earlier state, yet take longer than the service can tolerate. Record both recovery point and recovery time objectives. An isolated restore is useful because it tests permissions, keys, and the recovery process end to end without overwriting the primary.

For the warehouse fixture, change only the staging location first. This produces a clean demonstration of topology compatibility; a correct service choice cannot fix an invalid source location. Then restore compatible placement and change the retention assumptions. In a real design, document the exact location pair, the actual product restriction, and the evidence that a successful import can be repeated.

## Interactive Lab

```figure
google-42-data-placement
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Use the warehouse fixture for a staged evaluation export. Then model rarely accessed evaluation snapshots as objects. Pick a class compatible with the retention and read frequency, then record the result of deliberately introducing a location mismatch in the original warehouse plan.

## Shipped Artifact

Use [`outputs/data-placement.json`](../outputs/data-placement.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/42-storage-and-data-solutions
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Carry your data placement evidence into the [Cloud Run MCP capstone](../../46-cloud-run-mcp-service-capstone/docs/en.md); a passing isolated check is not by itself a release approval.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/storage/docs/storage-classes)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
