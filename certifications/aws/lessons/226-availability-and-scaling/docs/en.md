# Availability and Scaling Under Load

> Capacity in another Availability Zone is useful only if it can serve the surviving load.

**Type:** Tutorial
**Languages:** Python
**Prerequisites:** 220 Dop Orientation And Glossary, 02 Accounts And Regions
**Time:** ~45 minutes

## Learning Objectives

- Explain a zone failure boundary
- Calculate surviving steady-state capacity
- Select a metric tied to queue load
- Account for capacity warmup

## Build the Decision

This lesson follows the [DOP-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02.html) (PDF version 1.6), verified December 13, 2026.
This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS. It does not issue credentials or guarantee a pass.

Multi-AZ reduces sensitivity to a zone failure; it is not cross-Region disaster recovery. Use a load balancer across healthy targets in multiple AZs and check that a surviving zone has enough capacity. An Auto Scaling group can replace unhealthy instances when the relevant health check is enabled; a process-level health check must not eject every compute target merely because a global dependency is temporarily unreachable. Review scaling limits, placement capacity, quota headroom and cold start time before a peak.

Choose metrics that change in the right direction when you add capacity. For queue workers, scaling on per-worker backlog or age can be more actionable than CPU when service time and latency targets drive throughput. Target tracking seeks a target value, step scaling reacts in bands, and scheduled scaling prepares for predictable demand. A warmup interval can prevent new workers from being counted prematurely for some scaling calculations; it cannot make a slow initialization faster.

The simulator subtracts loss of the strongest zone before measuring headroom and estimates a lower bound on workers from a tested throughput per worker. It ignores warmup and variable service time; include them separately in your availability worksheet.

Treat each worker in the simulator as a ready GPU inference process, not a VM that has just booted. Benchmark completions per GPU under a representative model and prompt mix. For asynchronous embedding jobs, [EC2 Auto Scaling can target SQS backlog per instance](https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-using-sqs-queue.html); validate the model-load delay before assuming new instances reduce request wait time. Report cost per useful completed request alongside capacity, not GPU utilization alone.

### Size for a real failure domain

During an exam scenario, ask whether the failure is a single node, an AZ, a whole Region, or a shared dependency. For zone capacities of 30, 30 and 60 requests per second, total capacity of 120 looks sufficient for demand of 70, but losing the largest zone leaves only 60. Rebalancing to three zones of 40 leaves 80. That improvement assumes all surviving capacity is ready and traffic can be routed to it. Include the quota and health check assumptions in your evidence.

For queue workers, estimate available completions per minute using nodes with representative ready throughput. Compare that with arrival rate and how quickly existing backlog must drain. Raising a desired count is not the same as achieving it. A scheduled surge is useful for predictable peaks; pair it with tests that observe readiness and allow reactive scaling for demand beyond the schedule.

Read the applicable AWS scope directly: [Resilient Cloud Solutions](https://docs.aws.amazon.com/aws-certification/latest/devops-engineer-professional-02/devops-engineer-professional-02-domain3.html).

## Interactive Lab

```figure
aws-226-availability-and-scaling
```

Start with **balanced two-zone fleet**. Predict the decision before reading the result, then choose
**largest zone dominates** and isolate the condition that explains the changed decision.
The figure shows local scenario inputs in the same order as the Python function; names and values are illustrative, not AWS API parameters.
Identify one input change that would reverse the outcome. If two cases should have the same result, compare what each one actually establishes before assuming the policy is wrong.

## Practice Lab

Interpret the workers as ready GPU model servers. Lose the busiest zone, then rebalance the same number of workers and compare the two outcomes before proposing more GPUs.

From the lesson directory, run the demo:

```bash
python3 code/main.py
```

Each printed line pairs the case name with its observed decision. The input order is:
`workers_by_zone`, `workers_needed`, `rate_per_worker`, `demand`. Compare the demo against this expected decision matrix:

| Fixture | Expected outcome |
|---|---|
| balanced two-zone fleet | capacity sufficient |
| largest zone dominates | raise surviving capacity |
| single serving zone | add a failure domain |
| throughput bottleneck | raise surviving capacity |
| three-zone headroom | capacity sufficient |

Rebalance the same worker count across three zones. Compare the surviving capacity with the least balanced arrangement.

Add your own case to the local demo with the same input shape. In your notes, state a constraint the fixture does not model.
Keep expected answers separate from implementation: decide the outcome before calling the function. Then change one input back
and confirm the original outcome still holds. This is a decision simulator, not an emulator, an integration test, or a command
to change cloud state. It runs on Python's standard library without credentials, external package installs, or network access.

## Shipped Artifact

Copy the [availability budget](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/226-availability-and-scaling/outputs/decision-record.md) to `learning-artifacts/aws/226-decision-record.md`.
Fill it out with a synthetic example that differs from the shipped fixtures:

- Ready GPU throughput, queue delay after AZ loss and accelerator cost
- Per-zone healthy capacity at peak
- Throughput per worker and load
- Capacity after the largest zone fails
- Scaling signal and fallback

Include both an example that proceeds and a case that waits, fails or needs review. A decision record should let a peer
compare the two cases against the same policy. Write actual input values and a reason, not only a screenshot or the word
“passed.” Where data is missing, state what would produce the needed evidence and who would verify it before moving on.
If you make a simplifying assumption about an upstream dependency, call it out separately from the evidence you actually collected.
Have a peer read only the record and predict your decision. Any disagreement is useful: identify whether the policy is ambiguous,
the inputs leave a gap, or the verification did not test the claim.

## Verify It

```bash
python3 code/tests/test_decision.py
```

The test suite covers independent positive and negative decisions, including conditions that can have similar symptoms.
Add an assertion for your new fixture. Make sure the expected result changes for a reason you can write in one sentence.
If you cannot explain the result from the requirements, inspect the evidence and check whether your new test captures
the intended policy or an accidental implementation detail. A useful test can fail for the right reason, not just run
the code. Finally, record the commands and the observed outcomes next to the expected decisions in your artifact.
A complete result answers what you tested, what you did not test, and what would justify changing the decision.

## Capstone Connection

Show how inference capacity behaves after the largest serving zone fails. State the throughput and readiness assumptions.

Keep the evidence small enough to link from the capstone packet without copying sensitive or unrelated context.
Use the same identifiers and units across your packet so another learner can tie the record to the correct scenario and
verify the decision. In the real exam, re-evaluate the requirements in each scenario rather than treating a lab threshold as universal.
