# Network and Storage Economics

> The model rollout cost includes origin and edge transfers; the archive budget also needs retrieval costs.

**Type:** Build
**Languages:** Python
**Prerequisites:** 154-hybrid-connectivity-and-transit, 155-storage-data-and-database-boundaries, 159-compute-and-inference-unit-economics
**Time:** ~45 minutes

## Learning Objectives

- Trace metered network and storage paths
- Compare blended retrieval and delivery rates under a burst
- Quantify synthetic cost per GB in cents for the model weight distribution scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Flint Publishing

Flint Publishing distributes versioned public model weights to edge inference fleets and keeps restricted training snapshots for recovery. Each cold fleet rollout causes heavy transfers. The design must not trade an affordable serving path for unrecoverable training inputs.

## Design the Decision

Draw traffic paths and meter every hop, including cross-AZ or cross-Region transfer, endpoint data processing, NAT and transit. CloudFront cache behavior and Origin Shield can reduce origin fetches; use a cache key appropriate to content and authorization. Avoid caching private user output with a shared key. Compare NAT and S3 gateway endpoints for workloads with heavy S3 access, and include per-AZ path behavior in the model. Interface endpoints and Transit Gateway have different charge dimensions; moving to private networking is not automatically a savings.

Choose S3 lifecycle transitions from access and restore patterns, not age alone. Retrieval fees, minimum durations and restore lead time can overwhelm a lower storage rate. For EBS compare throughput, IOPS and storage independently, using the measured workload rather than upgrading all three by intuition. For Aurora or DynamoDB compare the shape of demand to capacity pricing and demand uncertainty before choosing a commitment. Establish replication and backup retention from RPO requirements and prove the receiving Region can decrypt restored data. A cheaper backup that restores too slowly is not a cheaper equivalent.

The design review checks 3.2 Optimize data transfer and network costs; 3.4 Optimize storage and database costs. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain3.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **synthetic cost per GB in cents** against the **maximum blended delivery rate**. Its ordinary observation is 18; compare it with 13 and 24. These are synthetic observations, not AWS prices, defaults, or measured guarantees. The model rollout cost includes origin and edge transfers; the archive budget also needs retrieval costs. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Compare a cold model rollout with a warmed cache; price artifact transfer and separately prove restricted snapshots are recoverable. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-160-network-and-storage-economics
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “cold-model traffic breaches budget”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `origin_cents`, `cache_cents`, `delivered_gb`, `cents_per_gb`. Include delivery costs from both origin and cache, regardless of their separate invoice lines. Keep each input in its stated unit; none refers to a live account. The demo compares three model weight distribution cases: model distribution meets blended budget; cache absorbs model rollout; cold-model traffic breaches budget. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(1, 1, 0, 18)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Flint Publishing, compare a cold model rollout with a warmed cache; price artifact transfer and separately prove restricted snapshots are recoverable. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [Model artifact transfer and restore worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/160-network-and-storage-economics/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Origin, edge and model-weight volumes**, **Training snapshot retrieval and restore time**, and **Cheapest compliant delivery path**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Add path-by-path volumes, transfer rates, retrieval patterns and the recovery deadline. Recommend only options that satisfy access and recovery requirements. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
