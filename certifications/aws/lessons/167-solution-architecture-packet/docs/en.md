# Solution Architecture Packet

> The architecture packet stays blocked if even one mandatory gate is unresolved.

**Type:** Build
**Languages:** Python
**Prerequisites:** 158-compliance-and-protection-controls, 160-network-and-storage-economics, 161-cost-allocation-and-lifecycle, 164-continuity-and-failure-experiments, 166-observability-evaluation-and-remediation, 05-teardown-and-evidence
**Time:** ~45 minutes

## Learning Objectives

- Integrate the architecture decisions into a review packet
- Block release when a single mandatory requirement is unproved
- Quantify unresolved mandatory gates for the regional RAG and agent architecture packet scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Northbank Response

Northbank Response is migrating a regional RAG assistant that retrieves authorized emergency procedures and proposes dispatch changes. The platform must keep human approval at the tool boundary, preserve an evidence trail, and recover useful cited answers on the backup model and index.

## Design the Decision

Draw ingestion from source revisions through embeddings and indexing, and the query path from caller authorization through retrieval, model inference and a separately authorized agent tool. Pin model and embedding versions. Put event acceptance and model completion behind distinct states. Require an unexpired approval bound to the exact dispatch action, and record a minimized audit event.

Compare an approved managed inference route against serving pinned weights on an accelerator fleet. Budget model requests, retries and index restore. Rehearse a cutover with a stale policy chunk and a failed model dependency, and prove that recovered citations respect the caller’s authorization. Gate release separately on architecture, security, cost, continuity and operations; passing four never compensates for failing the fifth.

The design review checks 5.4 Design operational automation and resilient systems. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down who owns each sign-off and what evidence they accept. The fixture allows **no unresolved mandatory gates**. The baseline is the approved packet. The second record models a repaired packet: the same five gates pass, but after collecting fresh evidence. The failed record leaves security, cost and operations unapproved. Work backward from each zero: an expired agent tool approval, an inference cost model that omits retries, and a failed model-and-index cutover drill are distinct issues that go to different decision owners.

Review one steady case and one failure case separately. Have a reviewer reproduce a blocked release for expired tool approval, an over-budget retry storm and an unproved model cutover, then produce evidence that would reopen each gate. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-167-solution-architecture-packet
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “tool approval, retry cost and cutover unproved”. Which domains are still approved? Then select “approval budget and rollout evidence repaired”. Although the flags match the baseline, the evidence behind three of them is new. An operator should be able to find that evidence, rather than infer approval from the flags alone.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `architecture`, `security`, `cost`, `continuity`, `operations`. Each field represents independent evidence accepted by its owner; 1 means accepted and 0 means unresolved. Keep each input in its stated unit; none refers to a live account. The demo compares three regional RAG and agent architecture packet cases: RAG release evidence accepted; approval budget and rollout evidence repaired; tool approval, retry cost and cutover unproved. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 1, 0, 1, 1)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Northbank Response, have a reviewer reproduce a blocked release for expired tool approval, an over-budget retry storm and an unproved model cutover, then produce evidence that would reopen each gate. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Five-domain RAG and agent architecture packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/167-solution-architecture-packet/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **RAG flow, model versions and inference isolation**, **Retry budget, citation recovery and cutover results**, and **Per-domain ADR, rejected alternative and evidence owner**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Ship the completed packet, not just a passing script. Include negative evidence from the altered approval and degraded replica, and state precisely which releases remain blocked. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
