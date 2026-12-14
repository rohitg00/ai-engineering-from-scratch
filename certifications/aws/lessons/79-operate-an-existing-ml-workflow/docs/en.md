# Capstone: Release and Operate an Existing ML and AI Workflow

> A parts warehouse gave you a design to implement and operate: land versioned scanner events in S3, train a model to route inspection work, and give authorized staff a Bedrock-backed runbook assistant.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 60](../../60-data-quality-leakage-and-bias/docs/en.md), [Lesson 66](../../66-human-and-rag-evaluation/docs/en.md), [Lesson 72](../../72-release-gates-for-ml-and-ai/docs/en.md), [Lesson 73](../../73-drift-alerts-and-response/docs/en.md), [Lesson 75](../../75-endpoint-scaling-and-training-cost/docs/en.md), [Lesson 76](../../76-agent-token-and-vector-cost/docs/en.md), [Lesson 78](../../78-guardrails-scans-and-audit-evidence/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Connect acceptance requirements across all four MLA-C02 domains.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A parts warehouse gave you a design to implement and operate: land versioned scanner events in S3, train a model to route inspection work, and give authorized staff a Bedrock-backed runbook assistant. The assistant can look up approved notes but may not update a work order. You own the release evidence for a candidate and its documented rollback path, not a redesign of the warehouse.

## The Concept

Make a readiness packet with inputs and decision owners. Group the data by case and validate provenance, split boundaries, feature parity, and approved runbook revisions. Record candidate and baseline evaluation on the same population; for the assistant, distinguish retrieval success, grounded task correctness and safe handling when no approved evidence exists. Save the immutable model, transform, prompt, tool-contract and index versions required for a reproducible release.

Use the supplied design rather than adding unnecessary services. Pick the SageMaker inference option that matches the inspection response contract and define a progressive rollout with measurable gates. Refresh and verify the knowledge base before marking the candidate ready. Keep the lookup connector scoped to read operations and enforce the restriction outside the model. Check that runtime logs do not disclose secret material or raw prompts, and record what evidence operators can use to reproduce failures.

Define how to act on an incident. If routed model errors rise, compare canary and incumbent by version; if the assistant cites stale text, isolate indexing and retrieval before changing model behavior. Restore a compatible manifest on rollback. Set explicit release blockers so a passed quality average cannot mask missing authorization or an unverified source sync. A credible packet distinguishes measured results, assumptions still awaiting live tests, and decisions that need independent approval.

## Common Traps

Do not promote incomplete evidence by calling it a clean result. A dry run does not grant AWS access or certify live capacity. In the capstone, if approval, authorization, or rollback evidence is missing, retain the failure reason and stop rather than changing the stated threshold.

## Interactive Lab

```figure
aws-mla-79-operate-an-existing-ml-workflow
```

Adjust **Open required gates** and observe **pending release gates**. The figure uses an illustrative
review limit of 0, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py
```

The program evaluates eight release gates against a synthetic readiness packet
and prints the names of pending gates. Start with the passing fixture. Then
copy the JSON to a learner-owned path and set the indexed runbook to an older
revision, add a write action to the tool's allowed operations, and remove
the prior index from the rollback manifest. Pass your copy to `main.py`.
Predict which three gates will be pending before rerunning the validator.
Compare the result with the figure at three open gates. Then repair one gate
without changing its stated threshold and check that the other two still block
promotion. The local gate evaluates evidence values, not AWS resources.

### Decision 1: The assistant answers correctly from a retired runbook revision. What should the gate do?

The design requires approved current evidence. Correct-looking prose from an obsolete source does not satisfy that constraint.

### Decision 2: What enforces the capstone's read-only tool boundary?

Apply a production permission boundary and a test for prohibited operations. Prompting and incomplete telemetry do not constrain effective authorization.

### Decision 3: Canary quality worsens after a compatible revision ships. What is the recovery target?

Restore the known-compatible versions of dependent parts, not an isolated artifact that may conflict with current resources.

## Shipped Artifact

Copy the [readiness packet](../outputs/readiness-packet.json) and
[decision card](../outputs/decision-card.md) into your study folder. Attach
your gate results, describe the evidence you would require to enable a live
canary, and write a rollback recommendation for each of the three failures.
Name an owner for each open gate and identify the exact versioned evidence to
review. Preserve the original fixture so the initial passing state can be
replayed. Do not include account IDs, keys, customer data, or private prompts.

## Verify It

```bash
python3 -m unittest discover -s tests -v
```

Check your card against your predictions and the validator output. Coverage
includes stale source, open write permissions, and incomplete rollback state.
Test exactly 0.90 recall and 0.95 grounded rate in your own packet; equality
satisfies the fixture's quality gate but these thresholds are not AWS guidance.
Even a completely passing fixture says `ready for review`, not `deployed`
or `approved`. A real reviewer should challenge test coverage, inspect live
evidence, and confirm a rollback can run under the intended credentials.

## Capstone Connection

Connect the evidence from the previous four domains into one recommendation:
data and transform integrity, independent model and retrieval evaluation,
a controlled and reversible rollout, and least-privilege operation. If any
required gate lacks trustworthy evidence, keep the disposition at review
required and hand the finding to its owner instead of weakening the gate.

## Further Reading

- [AWS MLA-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)
- [AWS technical documentation](https://docs.aws.amazon.com/sagemaker/latest/dg/model-registry.html)
