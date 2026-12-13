# Transform and Publish Curated Data

> Normalize records before exposing them; publish only a coherent output version.

**Type:** Build
**Languages:** Python
**Prerequisites:** 176-batch-ingestion-and-cdc
**Time:** ~45 minutes

## Learning Objectives

- Choose between ETL and ELT
- Validate input records before conversion
- Preserve rejects separately from good data
- Make publication atomic at the manifest boundary

## Build the Decision

A utility receives meter readings as JSON and wants a daily energy table for analytics. The upstream system writes energy in whole watt-hours, but analysts query kilowatt-hours. Choose a canonical representation, validate each raw record, and create a curated table with the units visible in the schema. A change in unit is a contract change even when the value is still numeric. Treat missing readings differently from genuine zeros so a data repair does not turn gaps into convincing but false totals.

### Decide where computation belongs

ETL applies transformation before loading the final destination. A Glue job can read raw files, join dimensions, and write curated Parquet to S3. EMR may fit a requirement for Spark runtime or cluster control. Redshift SQL is an ELT option when data is loaded into staging tables and transformations should use warehouse compute. A tiny event handler might fit Lambda's execution constraints, while a large shuffle, repeated schema scan, or long-running batch usually requires a different engine. Select by execution shape, data movement, and recovery needs, not by which service sounds most general. [The DEA guide](https://docs.aws.amazon.com/aws-certification/latest/data-engineer-associate-01/data-engineer-associate-01-domain1.html) also covers file conversion, partitioning, compression, and data APIs.

### Add a publication boundary

A consumer that lists a public prefix while a writer uploads parts can see a partial revision even if every individual object write is consistent. Stage a version at a private location and publish a manifest when the validation and completeness checks finish. Report accepted and rejected counts using the same input version. If the budget permits quarantining a limited number of bad records, publish the accepted set only with evidence of those exclusions; otherwise hold the version and keep the previous good manifest available. A rejected row should have a stable reason code and a reference to the restricted raw input, not a copy of private source data in operator logs.

For a real distributed writer, use a transaction-capable table or coordinate an atomic pointer update with concurrency controls. Verify that the reader follows the pointer and never scans staging as public data. Keep transformation inputs versioned so an old logical run can be reproduced. Unit conversion with decimal-safe units matters: raw integer milliunits or decimal arithmetic avoids binary floating-point surprises in exact reconciliation. Never overload a string with both a measurement and the entire status of its quality check.

### Model boundary

Here a completed Python list represents staging, and the return value represents a publication decision rather than an actual table transaction. The example expresses kWh as a string with three decimal places; a warehouse table could use a fixed-scale decimal column.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-178-transform-and-publish
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Clean delivery:** `[[1250,10],0]` → `["publish",0,["1.250","0.010"]]`. Both readings can be converted exactly.
- **Missing reading:** `[[1000,None],0]` → `["hold",1,[]]`. The only allowable reject count is zero.
- **One permitted reject:** `[[0,-1],1]` → `["publish",1,["0.000"]]`. The zero is a real reading.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Change the rejection allowance from zero to one. Re-run the same mixed fixture and compare the pointer decision. Add a case with a valid zero reading and demonstrate why it produces a different output from a missing reading.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/178-transform-and-publish/outputs/decision-record.md) to `learning-artifacts/aws/178-transform-and-publish-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Record the raw unit, output unit, quarantine policy, and the exact evidence that allows a new version to replace an older manifest.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Check that values convert exactly, missing and negative values count as rejects, and no accepted row is emitted as published when the rejection budget is exceeded.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

In the document pipeline, validate the public representation from a staged manifest before exposing it. Keep reject evidence separate from the readable index.
