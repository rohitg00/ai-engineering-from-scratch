# Data Lifecycle and Warehouse Loading

> Plan loading, retention, and restoring as separate obligations.

**Type:** Build
**Languages:** Python
**Prerequisites:** 180-data-store-selection
**Time:** ~45 minutes

## Learning Objectives

- Match retention to storage access patterns
- Choose bulk warehouse load and export paths
- Protect held versions from routine expiry
- Test a restore before retiring a source copy

## Build the Decision

A fisheries group stores nightly observation files for three years. Analysts run daily SQL over the latest 30 days, while incident reviews need recent originals and auditors occasionally request older exports. Draw a table listing each copy, who needs it, how quickly it must be recovered, and whether a contract or hold prohibits removal. The policy for an immutable original may differ from the policy for a derived warehouse table. A lifecycle rule cannot decide that distinction from the file's extension alone.

### Load in parallel; reconcile separately

With data landed in S3, Redshift COPY can bulk load staged files. Compared with one insert per source row, file-based loads can use parallel processing. A manifest can name an intended set of files so a partially delivered batch is not accidentally treated as complete. Inspect row counts and validate before replacing the production table or committing a logical version. [Redshift UNLOAD](https://docs.aws.amazon.com/redshift/latest/dg/r_UNLOAD.html) exports query results to S3; a successful export is not evidence that a later restore has the correct schema or access grants. Spectrum can query external lake data; federated queries target supported remote databases. Neither automatically copies the rows into a local warehouse table.

### Model transitions and expiry

Choose S3 storage classes from retrieval time, access frequency, minimum duration, request cost and resilience requirements. S3 Glacier classes differ in retrieval behavior. For a class where restore is required, the wait from requesting a restore to having usable data belongs in the recovery-time budget. Treat the first successful recovery test as evidence, not the product name or a cost projection. In versioned storage, current and noncurrent versions have different lifecycle controls. A delete marker in S3 does not by itself prove the underlying version bytes have been removed. IAM and key permissions still matter when a retained version is restored.

For the local policy, keep recent data active, archive it after a threshold and expire at a legal-policy boundary, unless a hold blocks transition and expiry in this conservative model. The policy evaluates metadata, not a live bucket. Make the thresholds inclusive so that “30 days” doesn't mean different things to two jobs. Test age zero and both edges. Validate the recovery process with tiny synthetic inputs, a named storage class and restoration window, and a check for a restored record that still uses the governed schema. The [S3 lifecycle guide](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html) describes how those operations work for real objects.

### Model boundary

This is a policy classifier, not a simulator of S3 Object Lock or Lifecycle eligibility. The hold blocks both transition and expiry in this exercise by local choice; AWS transition rules and retention enforcement are separate.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-182-data-lifecycle-and-warehouse-loading
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Recent data:** `[29,30,90,False]` → `"active"`. It is below the archive threshold.
- **Archive boundary:** `[30,30,90,False]` → `"archive"`. The archive boundary is inclusive.
- **Audit hold:** `[120,30,90,True]` → `"hold"`. The hold takes priority over age.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Change the archive threshold, then test ages right before and on the boundary. With archive and expiry thresholds of 30 and 90 days, compare a 100-day object with and without a hold. Outline when a verified warehouse export would be rebuilt from the originals.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/182-data-lifecycle-and-warehouse-loading/outputs/decision-record.md) to `learning-artifacts/aws/182-data-lifecycle-and-warehouse-loading-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Include a copy matrix covering source, recent warehouse data, exported results, archive, and approved evidence. Specify who may authorize expiry and what proves restore usability.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

A held copy remains protected from the modeled policy; non-held copies at the expiry boundary are candidates for expiry. Validation rejects a reversed or negative threshold.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

The capstone must demonstrate that changing the serving manifest is not the same as deleting previous releases, and that every derived copy appears in the retention plan.
