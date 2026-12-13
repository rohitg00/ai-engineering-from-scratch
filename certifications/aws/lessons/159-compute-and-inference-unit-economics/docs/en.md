# Compute and Inference Unit Economics

> Measure total accelerator spend per valid forecast, including retries.

**Type:** Build
**Languages:** Python
**Prerequisites:** 152-bedrock-rag-and-inference, 04-cost-guardrails
**Time:** ~45 minutes

## Learning Objectives

- Model steady and burst usage with separate rates
- Measure spend per successful, not attempted, forecast
- Quantify synthetic cost per forecast in cents for the accelerator inference economics scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Grove Weather

Grove Weather uses a small steady fleet for time-critical forecasts and batch inference for storm backfills. It must compare GPU and Inferentia serving on useful forecasts rather than accelerator hours, while accounting for retries and quality.

## Design the Decision

Score price against usage shape and required outcomes. Measure a stable floor before purchasing compute commitment; Savings Plans discount eligible usage in exchange for a spend commitment, while capacity assurance is a separate decision. Spot suits interruptible workloads with checkpointing and retry tolerance; keep deadline-sensitive minimum capacity on a suitable alternative. Start with right-sizing and utilization evidence before committing to a high steady rate. Include egress, storage, telemetry and the cost of processing failures, not merely the instance rate.

Benchmark GPU and Inferentia candidates with the same model quality target, model compatibility, latency budget and batch size. Compare SageMaker AI endpoint capacity with task-appropriate managed model pricing where relevant; Bedrock token-based charges are not the same meter as GPU instance-hours. For training, benchmark Trainium separately against GPUs on spend to reach the same evaluation target. A cheaper attempt loses if it causes more retries or fails the quality floor.

The design review checks 3.1 Design architectures based on AWS pricing models. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain3.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **synthetic cost per forecast in cents** against the **maximum acceptable unit cost**. Its ordinary observation is 40; compare it with 31 and 52. These are synthetic observations, not AWS prices, defaults, or measured guarantees. Measure total accelerator spend per valid forecast, including retries. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Replay an interrupted accelerator batch and record cost per valid forecast, including recomputed work. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-159-compute-and-inference-unit-economics
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “accelerator retries breach cost ceiling”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `attempt_spend`, `retry_spend`, `completions`, `unit_ceiling`. The budget denominator excludes unsuccessful forecasts but their costs still count. Keep each input in its stated unit; none refers to a live account. The demo compares three accelerator inference economics cases: quality-passing baseline; batching reduces forecast cost; accelerator retries breach cost ceiling. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(100, 0, 0, 40)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Grove Weather, replay an interrupted accelerator batch and record cost per valid forecast, including recomputed work. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Accelerator cost per valid forecast worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/159-compute-and-inference-unit-economics/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **GPU and Inferentia quality and throughput**, **Baseline, retry cost and capacity assumptions**, and **Commitment choice and capacity risk**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Carry the measured baseline, estimate range and budget stop forward. Quantify the cost impact of retries and the owner responsible for changing the ceiling. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
