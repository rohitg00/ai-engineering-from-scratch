# Schema Evolution and Data Lineage

> Define who can still read a new version and prove where its rows came from.

**Type:** Build
**Languages:** Python
**Prerequisites:** 181-catalog-and-partitions
**Time:** ~45 minutes

## Learning Objectives

- Compare compatible and breaking changes
- Apply an explicit consumer contract
- Track raw-to-derived lineage
- Plan replay and migration for changing columns

## Build the Decision

An inference log adds an optional evaluator note. A second proposal replaces integer latency with text that includes a unit suffix. A third removes the latency column even though an older evaluation job still reads it. Judge compatibility using actual mixed-version reads, and record the input snapshot, transformation revision and schema used to produce every evaluation dataset.

### Make a compatibility contract

An additive nullable field is often compatible with older name-based readers that ignore unknown fields, provided a new reader can accept absence in older records. Environments that enforce strict schemas or read fields by position need stricter rules. Rename and drop operations need a migration even if the backing format supports metadata operations: a downstream query may still reference the old name. An integer-to-string type change can alter sort and aggregation behavior. A numeric widening may be safe in one format but incompatible with a constrained application. Do not decide compatibility by catchy rules without spelling out the consumer assumptions.

### Observe lineage, not just names

A crawler can update discovered schemas, but a scheduled crawler successfully detecting drift does not approve it. Store a versioned contract, compare new producer schemas against it before transformation, and publish a named version only after representative readers pass. Lineage links a particular curated release to original objects, code version, source offset or manifest, and policy evidence. If an archived day was produced with older semantics, a backfill under the new contract must reproduce the old result or clearly publish a distinct revision. If a downstream table depends on the inferred type of one partition, list the queries and dashboards that must be tested during rollout.

Plan the migration in stages. Publish a compatible view or dual representation when older readers need time to move. Add a metric for traffic on the old contract and retire it after a declared interval. Test old-writer/new-reader, new-writer/old-reader, and mixed historical reads separately. Keep a documented mapping to support AWS DMS Schema Conversion or AWS SCT when migrating dialects; automatic conversion does not prove consumers still get equivalent results. Record who can accept an incompatible change and how to roll the manifest back. The [DEA guide's store management domain](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain2.html) explicitly covers schema evolution and lineage, not just the names of migration tools.

In the local exercise an old nullable field made required, a removed field, any type change, or a newly required field is flagged. Keeping the old field while adding an optional replacement yields no modeled issue; that does not tell a consumer which one to prefer. That decision belongs in the migration contract.

### Model boundary

The checker assumes name-based readers allow optional additions and uses pairs of type name and nullable status. It will not infer compatibility from aliases, widening conversions, default values, or format-specific capabilities.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-183-schema-evolution-and-lineage
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Optional evaluator note:** `[{"latency_ms":["int",False]},{"latency_ms":["int",False],"note":["text",True]}]` → `[]`. Older name-based readers can ignore an evaluator note.
- **Latency integer becomes text:** `[{"latency_ms":["int",False]},{"latency_ms":["text",False]}]` → `["latency_ms: type changed"]`. An aggregation could have different semantics.
- **Evaluator loses latency:** `[{"latency_ms":["int",True]},{}]` → `["latency_ms: removed"]`. Consumers using the name can break.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Add an optional replacement for an old required field and preserve the old field. Then drop the old field and observe the issue. Try a same-type change to nullability and decide whether the model catches the contract violation you expect.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/183-schema-evolution-and-lineage/outputs/decision-record.md) to `learning-artifacts/aws/183-schema-evolution-and-lineage-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Record old and new contracts, readers at risk, one historical-read fixture, migration owner, rollback link, and versioned sources for one derived release.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Issue reasons identify removals, changed types, tightened nullability and newly required fields. Tightening and type change can both be reported for one field.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

Version the chunk schema independently of content changes. Preserve lineage to source document version and chunking code so a future index can be rebuilt or rolled back.
