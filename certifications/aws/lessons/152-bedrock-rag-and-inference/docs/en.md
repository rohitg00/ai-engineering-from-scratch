# Bedrock, RAG, and ML Inference

> An apparently fluent answer does not count as cited without supporting retrieval evidence.

**Type:** Build
**Languages:** Python
**Prerequisites:** 151-event-driven-and-container-platforms, 06-bedrock-fundamentals, 07-model-selection
**Time:** ~45 minutes

## Learning Objectives

- Assess retrieval and source accountability
- Isolate the case where a correct citation leaks private data
- Quantify citation coverage in percent for the policy retrieval scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Juniper Water

Field engineers ask for operating procedures with a source link. Revisions invalidate old instructions, and contractors are allowed to see only a regional subset. An existing predictive model calculates pressure risk from structured data.

## Design the Decision

Split ingestion from query. On ingestion track document identity, revision, sensitivity, extraction, chunking, embedding and index status. At query time resolve caller access, filter authorized documents before generation, retrieve evidence and abstain when the citation is weak. Bedrock Knowledge Bases can coordinate ingestion and retrieval against a supported backing store; the application still owns authorization, source validity, and evaluation. Remove or supersede outdated material and track the time until queries stop seeing it. Retrieval is not model training and a vector store is not an access-control boundary by itself.

Use Bedrock model inference for generative completion and consider SageMaker AI endpoints when serving the existing trained predictor as a model deployment. Keep separate latency, quality, and load requirements for each. In a multi-account Bedrock pattern a central AI service can own invocation roles, model policy and monitoring; tenancy and document permissions do not disappear at that boundary. A remote inference route can be rejected even if fast when the approved Regions, delivery guarantees, or data handling policy do not permit it.

The design review checks 1.2 Integrate AI and ML services into architectures. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain1.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **citation coverage in percent** against the **minimum coverage of answerable requests**. Its ordinary observation is 94; compare it with 99 and 86. These are synthetic observations, not AWS prices, defaults, or measured guarantees. An apparently fluent answer does not count as cited without supporting retrieval evidence. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Index two versions of one procedure and test a contractor in the wrong region; score both authorization and citation coverage before releasing ingestion changes. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-152-bedrock-rag-and-inference
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `cited`, `answerable`, `coverage_percent`, `forbidden_hits`. An unauthorized retrieval fails the release even if citations meet the target. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 0, 94, 0)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Juniper Water, index two versions of one procedure and test a contractor in the wrong region; score both authorization and citation coverage before releasing ingestion changes. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Retrieval acceptance rubric with authorization cohorts](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/152-bedrock-rag-and-inference/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Source cohort and revision**, **Authorized retrieval and abstention**, and **Predictive model endpoint and release quality**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Write the ingestion lag budget and the source authorization model in separate ADRs. Shared inference costs can be optimized without sharing retrieval grants. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
