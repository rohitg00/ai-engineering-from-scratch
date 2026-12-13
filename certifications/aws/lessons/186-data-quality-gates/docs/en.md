# Data Quality Gates and Quarantine

> Do not let clean-looking percentages hide missing input or empty output.

**Type:** Build
**Languages:** Python
**Prerequisites:** 178-transform-and-publish, 184-sql-and-query-efficiency
**Time:** ~45 minutes

## Learning Objectives

- Define completeness and validity checks
- Use a stable denominator for quality rates
- Quarantine with reason codes
- Gate publication on version-specific evidence

## Build the Decision

A conservation organization receives a vendor feed with expected visit counts by region. The parser rejects malformed events. The remaining rows look clean, so a team reports 100% validity. That is the wrong denominator: a quality gate should usually reconcile received, accepted, rejected and expected counts, with a separate rule for sources that legitimately send empty batches. A pipeline that accepts zero rows out of zero is not automatically ready. A release criterion needs both correctness and coverage.

### Use independent assertions

Completeness can measure received parts versus an upstream manifest or record counts over a known time window. Validity checks field types and bounds. Uniqueness applies at the intended business grain; a repeated document and a document with many chunks are not the same problem. Consistency may compare sums or identifiers between reference tables. Freshness compares the data and observation timestamps against their objective. An aggregate can pass while one tenant or partition is entirely missing. Define the sample window and segment checks where a global ratio can hide a material gap.

AWS Glue Data Quality can help express data quality rules in Glue contexts, and SQL in Athena or Redshift is useful for reconciliation. Do not introduce a tool solely to count known assertions; start with the invariants. [AWS Glue Data Quality documentation](https://docs.aws.amazon.com/glue/latest/dg/glue-data-quality.html) describes where its rules run and produce results. Choose actions separately from measures: a malformed payload may go to restricted quarantine, a schema-wide break may block release, and a report of missing input may alert the source owner. Quarantine must not become an indefinite private-data dump that evades retention and access policy.

### Publish evidence with the release

Record counts and thresholds keyed to the immutable input manifest. Changing thresholds between attempts can make the same input pass under a different policy; log the policy version. Prefer whole integer comparisons at rate boundaries when the inputs are exact counts. Ten rejects out of 100 meet an inclusive cap of ten percent; eleven do not. A missing expected record is a separate reason to hold publication even if no received record was invalid. If the policy cannot judge a legitimate empty feed, add an explicit supported path instead of silently changing a denominator.

In the lab, the expected and received totals should match, the batch should be nonempty, and the reject percentage must stay within the stated budget. Report both coverage and rate issues if both fail. Verify that every expected row ends up in either the clean or rejected count before accepting a new release.

### Model boundary

The local gate counts a trusted expected total; it cannot recognize wrong identities with the same count. A production design may need file hash reconciliation, primary-key comparisons and partition-specific evidence.

The examples use synthetic data and Python's standard library only. No AWS account, SDK, credentials, or network access is required. This is an independent community curriculum, not affiliated with, endorsed by, sponsored by, or authorized by AWS. Review the linked public documentation for provider behavior; the model below exercises the decision rule rather than reproducing a managed service.

## Interactive Lab

```figure
aws-186-data-quality-gates
```

Predict each outcome before selecting its scenario. Name the input that controls the decision, then compare it with the fixture in the practice lab. The selector displays observations from the fixed examples; modifying your local fixture affects the Python lab, not this figure.

- **Exact reject cap:** `[100,100,10,10]` → `[]`. The ten-percent boundary is inclusive.
- **Unexpectedly short feed:** `[100,50,0,10]` → `["coverage"]`. Validity cannot compensate for missing input.
- **Too many rejects:** `[100,100,11,10]` → `["reject rate"]`. The ratio exceeds the declared limit.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

Compare ten rejects in 100 inputs with eleven rejects. Then keep the ten percent cap but send only half of the expected input. Record which assertions distinguish the cases.

Write down the expected result before editing the fixture. If you get a different result, find the first input or predicate where your interpretation differs from the implementation. Then add a test for the new case so that a learner who changes the implementation has to preserve the rule or explicitly revise it.

## Shipped Artifact

Copy [the decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/186-data-quality-gates/outputs/decision-record.md) to `learning-artifacts/aws/186-data-quality-gates-decision-record.md`. Record the original experiment and the variant you ran. Preserve the inputs, the expected and observed decisions, and the assumption that would most change the decision if it were false. Keep synthetic values in the artifact, not account identifiers, record payloads, or private data.

Write a quality contract with numerator, denominator, threshold, actionable reject codes, and the exact condition that updates the public manifest pointer.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Coverage failure and rejection-rate failure can both be reported. Invalid counter combinations should fail separately from a modeled quality hold.

Check the default cases against the figure and save the output for the variant you added. If it fails, include the difference in your decision record rather than changing the expected value to match the current implementation. The tests establish the behavior of the offline model only; they do not establish cloud configuration, permissions, throughput, billing, or a production readiness claim.

## Capstone Connection

The capstone fails closed if any declared input is invalid or missing. Retain a previous good manifest, keyed by run and policy context, when a replacement does not pass.
