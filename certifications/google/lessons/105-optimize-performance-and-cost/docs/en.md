# Optimize Performance and Cost

> Cut the cost of successful work without trading away latency or quality.

**Type:** Build
**Languages:** Python
**Prerequisites:** [104](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F104-observe-and-troubleshoot-workloads&track=google-devops)
**Time:** ~50 minutes

## Learning Objectives

- Compare total and per-operation cost
- Interpret utilization and tail latency together
- Choose Spot, reservations or discounts for the demand profile
- Check the performance and quality of agent changes

## Define the cost denominator

A cheaper hour is not always a cheaper service. If a new rollout costs 20% less but completes 40% fewer operations, its cost per success rises. Start with a unit that reflects delivered value, such as an eligible answer that satisfies the groundedness and latency gates. Include retry, data movement and observability charges where attributable. Align measurement windows across time of day, workload mix, model version and regions. Use billing export data with the right dimensions and timestamps; late-arriving costs and unallocated shared charges should be visible, not silently attributed to whichever team ran last.

Watch latency and error distributions as well as unit cost. Average CPU at 20% can hide a queue for inference GPUs or a saturated retrieval dependency, and average latency can hide an unacceptable p95. Scale based on the bottleneck and maintain enough headroom for a realistic incident scenario. Inspect utilization recommendations and the underlying evidence before rightsizing a workload. Active Assist and recommenders surface opportunities but the operator still needs to check requirements: an unused resource could be a planned recovery standby, and lowering memory could change eviction risk under load.

## Match the pricing and capacity mechanism

Spot VMs trade availability for price and can suit a restartable embedding backfill with checkpoints. Do not use them as the only capacity for noninterruptible inference. Compare GPU-backed serving and CPU serving on the same request mix; measure accelerator idle time, queueing, batch size, accepted answers, and p95 before choosing. Committed-use discounts can fit stable, measured baseline usage, not a temporary spike or speculative future migration. Sustained-use discounts apply automatically to eligible usage under the documented rules rather than requiring a commitment. Check whether network tiers and data transfer patterns change delivery performance or cost. Use reservations to address capacity availability when appropriate and evaluate discounts separately; committing to spend does not remove the need to test service capacity.

For serverless and Kubernetes inference workloads, experiment with concurrency, resource requests, and minimum replicas under representative traffic. A higher concurrency ceiling can reduce instance overhead but increase per-request queueing if the process or dependency saturates. Lowering minimum instances can increase cold-start latency. In GKE, rightsize Pod resource requests with scheduling, autoscaling and throttling in mind, not just one peak number. Run a reversible change and inspect both early and steady-state effects before expanding it.

## Measure the economics of an agent workflow

Model and tool calls often scale with input length, output length, retries and redundant context. Reduce repeated context and set a justified response or budget bound; measure that the agent still completes the intended work. Cache only where response reuse is valid and the intended security boundary permits it. For predictable, sustained model throughput, compare Provisioned Throughput with pay-as-you-go alternatives using comparable demand and model constraints. Reservations do not by themselves improve prompt quality, and lower tokens are not success if more tool calls or retries replace them.

Compare the fixture's baseline GPU pool (2,000 cents, 1,000 accepted RAG answers) with the candidate's smaller GPU pool and higher batch limit (1,600 cents including retries). At 1,000 successes, unit cost drops from 2.0 to 1.6 cents; at 700 it rises to about 2.29 cents. The candidate must also meet the 350 ms p95 and 96% groundedness gates. These are scenario inputs, not Google Cloud prices or product defaults. In a real comparison, define comparable cohorts, record quality and latency distributions, and set a rollback condition before changing capacity.

## Interactive Lab

```figure
google-105-unit-economics
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

Set the candidate to 700 accepted RAG answers without changing total cost, then restore successes and raise p95 latency past the ceiling. Show why each plan should hold for a different reason. Play out an interrupted inference worker by enabling Spot for a noninterruptible serving workload. Record who bears the cost of a false positive in your optimization proposal.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/105-optimize-performance-and-cost/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/105-optimize-performance-and-cost
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Carry your packet into the [DevOps release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F119-devops-release-capstone&track=google-devops). Preserve the evidence and the counterexample from your exercise so the final reviewer can distinguish an untested control from a verified one.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/billing/docs/how-to/export-data-bigquery)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
