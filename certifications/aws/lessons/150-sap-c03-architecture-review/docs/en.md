# SAP-C03 Architecture Review

> The API acknowledgement includes gateway work and durable enqueue, not the model runtime.

**Type:** Build
**Languages:** Python
**Prerequisites:** 00-exam-guides-and-versions, 01-aws-service-glossary
**Time:** ~45 minutes

## Learning Objectives

- Define the inference acknowledgement boundary
- Identify the outcome that has actually become durable
- Quantify request duration in ms for the queued GPU inference scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Brindle Rail

The rail operator exposes a defect-detection API for station camera frames. GPU workers can finish well after the 800 ms submission deadline, and a retry must not publish a second result or blindly request another billed inference.

## Design the Decision

Give each frame and model version a stable job key. Persist the accepted job before returning a status URL. An SQS handoff decouples the API from GPU queueing and warm-up, but at-least-once delivery requires an idempotent worker and a conditional result write. Track accepted, running, uncertain and completed separately.

A synchronous endpoint is viable for warm, short inference if load tests include the tail and timeout reconciliation. Use Step Functions for multi-step work that must resume after a wait. If a worker times out after invoking a model, look up the durable job result before retrying; do not claim that orchestration makes the inference and result write atomic.

The design review checks 1.1 Design architectures built for the cloud. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. This track follows SAP-C03, effective November 17, 2026. SAP-C02 was in use through November 16 and had four domains; C03 has five. Do not use an older blueprint or third-party question bank to infer today’s task coverage. AWS publishes 75 questions (65 scored, 10 unscored), 180 minutes, a 300 USD base fee and a 750 minimum scaled score. Use the official booking page for localized pricing. Course percentages are raw practice scores, not scaled AWS scores. [Compare editions](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/sap-03-comparison.html).

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **request duration in ms** against the **maximum API response**. Its ordinary observation is 800; compare it with 350 and 1,400. These are synthetic observations, not AWS prices, defaults, or measured guarantees. The API acknowledgement includes gateway work and durable enqueue, not the model runtime. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Snapshot job state after a worker timeout and two retries; show that each frame and model version publishes one result. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-150-sap-c03-architecture-review
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “waiting on inference exceeds deadline”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `gateway_ms`, `handoff_ms`, `limit_ms`. Reconcile ambiguous inference results in a separate durable workflow; this lab only computes the synchronous response budget. Keep each input in its stated unit; none refers to a live account. The demo compares three queued GPU inference cases: durable GPU-job handoff; faster enqueue path; waiting on inference exceeds deadline. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(501, 300, 800)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Brindle Rail, snapshot job state after a worker timeout and two retries; show that each frame and model version publishes one result. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [GPU inference acknowledgement and replay worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/150-sap-c03-architecture-review/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Model execution and durable result**, **Inference status and duplicate prevention**, and **Settlement lookup and duplicate proof**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Capture the stable frame/model key and prove a timed-out worker cannot publish two predictions. Return a job status URL rather than an inference result before completion.
