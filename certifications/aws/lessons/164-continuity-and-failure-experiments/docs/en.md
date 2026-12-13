# Continuity and Failure Experiments

> A feature-store failure must stop the drill when valid prediction probes breach the limit.

**Type:** Build
**Languages:** Python
**Prerequisites:** 163-disaster-recovery-and-backup
**Time:** ~45 minutes

## Learning Objectives

- Form a falsifiable continuity hypothesis
- Choose a safe and observable experiment stop condition
- Quantify failed prediction probes in percent for the inference continuity drill scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Heron Transit

Heron Transit serves a model that classifies delays. Endpoint health stayed green while requests failed on a feature store timeout. The team needs separate single-AZ and regional exercises that detect invalid predictions, not just failed connections.

## Design the Decision

State a steady-state hypothesis in user terms: valid predictions within a latency bound over a fixed interval. Map failure domains, including capacity and dependencies outside the service account. Multi-AZ deployment does not prove Region-loss continuity. A dependency may be common to both targets, and a successful health endpoint can hide failed writes. Choose the cheapest architecture that meets measured objectives and test during representative load with a safe synthetic transaction.

AWS Fault Injection Service can run controlled experiments with explicit targets and stop conditions. Choose one bounded hypothesis, an owned target and a stop alarm before beginning; do not turn a failover test into simultaneous uncontrolled changes. Include service quotas and recovery-side capacity in the experiment. AWS Resilience Hub assessments and Systems Manager runbooks can support planning and repeatability, but evidence is a measured response plus a verified recovery, not a green planning dashboard. Keep separate decisions for fallback, failover and failback.

The design review checks 4.3 Design solutions to meet business continuity and resiliency requirements. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain4.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **failed prediction probes in percent** against the **maximum permitted drill error rate**. Its ordinary observation is 3; compare it with 1 and 8. These are synthetic observations, not AWS prices, defaults, or measured guarantees. A feature-store failure must stop the drill when valid prediction probes breach the limit. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Simulate a feature-store timeout and verify the quality probe triggers the stop even when endpoint health stays green. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-164-continuity-and-failure-experiments
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “prediction failures trigger abort”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `failed_requests`, `total_requests`, `stop_percent`, `alarm_live`. The fixture stops above the error ceiling and when its safety alarm is unavailable. Keep each input in its stated unit; none refers to a live account. The demo compares three inference continuity drill cases: prediction failures within stop budget; fewer invalid predictions; prediction failures trigger abort. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 100, 3, 0)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Heron Transit, simulate a feature-store timeout and verify the quality probe triggers the stop even when endpoint health stays green. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Inference failure experiment worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/164-continuity-and-failure-experiments/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Prediction hypothesis and bounded target**, **Quality stop signal and accountable operator**, and **Recovery and adverse drill evidence**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Attach the hypothesis and alarm-backed stop to the runbook. Keep the failure scope, business probe and failback procedure separately reviewable. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
