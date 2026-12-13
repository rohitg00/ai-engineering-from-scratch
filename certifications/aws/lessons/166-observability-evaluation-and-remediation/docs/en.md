# Observability, Evaluation, and Remediation

> Fast invalid results are failures when the SLI measures useful completion.

**Type:** Build
**Languages:** Python
**Prerequisites:** 153-agentcore-and-human-approval, 165-infrastructure-delivery-and-rollback, 08-offline-simulator-harness
**Time:** ~45 minutes

## Learning Objectives

- Define a useful completion SLI
- Separate latency changes from quality and tool regressions
- Quantify valid workflow completions in percent for the crew assistant scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Linden Energy

A crew assistant finishes calls on time, but some tools are timing out and signing users up for work twice. Operators need telemetry per workflow stage and an automated response that cannot overwhelm a shared dependency.

## Design the Decision

Track a service-level indicator that matches a user result. Decompose latency by model, retrieval and tool call, link logs and traces with a correlation ID, and keep sensitive text out of routine telemetry. CloudWatch metrics and alarms support measurement and notification, and OpenTelemetry can provide standard instrumentation. A synthetic transaction checks a designed path; real-user monitoring covers a different population. Use both when an issue occurs only for actual users.

Bedrock Evaluations can help compare candidate application or model outputs; define task success and review representative failures independently from throughput. Watch model drift or quality, agent completion and per-tool outcomes, not only inference latency. A drop in quality can happen with stable infrastructure. For remediation, use rate limits, circuit breakers, bounded retries with jitter and a named incident owner. EventBridge and Systems Manager can route events or run controlled procedures, but keep approval and reversal explicit for high-impact actions. Prefer a safe stop over repeatedly invoking a failing dependency.

The design review checks 5.3 Design observability and monitoring solutions; 5.2 Design CI/CD and DevSecOps pipelines; 5.4 Design operational automation and resilient systems. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain5.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **valid workflow completions in percent** against the **minimum success SLO**. Its ordinary observation is 99; compare it with 100 and 95. These are synthetic observations, not AWS prices, defaults, or measured guarantees. Fast invalid results are failures when the SLI measures useful completion. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Replay a healthy sample and a delayed tool sample; check where time went, whether retry is safe and how a bad release is blocked. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-166-observability-evaluation-and-remediation
```

Read the fields in the order shown above the selector. Predict the verdict before switching to Boundary failure. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `completions`, `invalid`, `started`, `goal_percent`. Fast but wrong completions count as errors, as do workflows that never complete. Keep each input in its stated unit; none refers to a live account. The demo compares the three reviewed cases. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(100, 0, 0, 99)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Linden Energy, replay a healthy sample and a delayed tool sample; check where time went, whether retry is safe and how a bad release is blocked. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Observability and bounded-remediation runbook](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/166-observability-evaluation-and-remediation/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Valid completions and stage telemetry**, **Evaluation cohort and regression threshold**, and **Bounded remediation with reversal**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Bring the SLO, trace fields, quality cohort and bounded runbook into the final review. Link remediation to a symptom that has actually been measured. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
