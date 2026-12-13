# Disaster Recovery and Backup

> End the recovery timer at an authorized, cited answer rather than a healthy database.

**Type:** Build
**Languages:** Python
**Prerequisites:** 156-identity-and-key-separation, 162-migration-waves-and-cutover
**Time:** ~45 minutes

## Learning Objectives

- Compare recovery patterns against business tolerances
- Measure end-to-end time and actual data loss independently
- Quantify end-to-end recovery time in minutes for the RAG disaster recovery scenario
- Validate both normal and adverse evidence before proposing a change

## Case Study: Slate Freight

Slate Freight relies on an operator RAG assistant. It can lose at most ten minutes of source updates and must restore authorized cited answers within forty minutes. Vector snapshots, regional inference capacity and key access have blocked earlier exercises.

## Design the Decision

Treat RPO as tolerated data loss and RTO as tolerated interruption. Inventory the end-to-end recovery path: detection, decision, capacity, data, routing and user validation. Backup and restore generally keeps less always-on capacity than warm standby; pilot light keeps selected components running, while warm standby is a scaled-down complete workload. Multi-site active-active adds concurrency, conflict handling and operating cost. Compare demonstrated RTO and RPO rather than relying on the pattern name.

AWS Backup can manage backup and retention policies with cross-account copies for supported resources; verify the restore account, key policy and quota. Consider Elastic Disaster Recovery for supported continuous replication of servers; distinguish launching recovery instances from a tested application recovery. Route 53 health checks, Global Accelerator and Application Recovery Controller can participate in traffic changes; none verifies every dependency by itself. Consider S3 Object Lock or Backup Vault Lock for suitable retention controls and test access to readable retained evidence.

The design review checks 4.2 Design disaster recovery architectures; 4.3 Design solutions to meet business continuity and resiliency requirements. The task descriptions are from the public AWS guide; the cases, exercises and practice questions in this course are original. Use the [SAP-C03 domain guide](https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03-domain4.html) to trace the decision to the current blueprint. The question in this case is not which service name sounds closest; it is which option preserves the workload’s stated contract when an assumption stops holding.

### Review the boundary

Before comparing services, write down the decision owner and the event that starts the measurement. Define the evidence the owner actually trusts. The fixture measures **end-to-end recovery time in minutes** against the **maximum accepted restore duration**. Its ordinary observation is 40; compare it with 32 and 62. These are synthetic observations, not AWS prices, defaults, or measured guarantees. End the recovery timer at an authorized, cited answer rather than a healthy database. Capture the raw observation, the time of collection and the validation used to decide whether it was reliable.

Review one steady case and one failure case separately. Restore the vector snapshot and source data in the recovery account, replay later revisions, and verify a cited answer plus a denial for another tenant. Make an explicit decision about what is allowed to proceed while evidence is missing. A reviewer should be able to reconstruct your decision without treating the figure’s passing state as authorization to provision anything.

## Interactive Lab

```figure
aws-163-disaster-recovery-and-backup
```

Read the fields in the order shown above the selector. Predict the verdict before selecting “vector restore exceeds RTO”. What still appears healthy in that case, and what actual requirement stops approval? Compare the alternate fixture with the baseline and identify which field changed the decision margin. In the capstone, a gate should tell an operator which evidence to obtain next, rather than simply labeling the system unhealthy.

## Practice Lab

From this lesson directory, run:

```bash
python3 code/main.py
```

The function receives `detect_minutes`, `restore_minutes`, `validate_minutes`, `lost_minutes`, `rto`, `rpo`. A fast restore with excessive loss fails; the timer ends only when the assistant returns an authorized, cited answer. Keep each input in its stated unit; none refers to a live account. The demo compares three RAG disaster recovery cases: cited retrieval restored in time; warm vector recovery; vector restore exceeds RTO. In a copy of the fixture, change one field at a time so you can attribute the verdict to a specific decision rule. Test the additional adverse record `(6, 20, 6, 11, 40, 10)`; explain what it reveals beyond the supplied boundary failure.

Then draft a test in business terms that this function cannot settle. For Slate Freight, restore the vector snapshot and source data in the recovery account, replay later revisions, and verify a cited answer plus a denial for another tenant. Separate the outcome you can model in a tuple from the end-to-end evidence needed to verify the architecture. Save both kinds of evidence; do not claim the local simulation proves actual AWS behavior.

## Shipped Artifact

Copy the [RAG recovery exercise worksheet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/163-disaster-recovery-and-backup/outputs/review-sheet.md) into `learning-artifacts/aws/`. Complete the fields for **Vector and source restore with recovery identity**, **Authorized citation probe, RTO and source-update RPO**, and **Traffic change, authorized citation probe and failback**. Include observation times and the expected result for the extra adverse case. Have another reviewer repeat a decision from the logged inputs and identify an assumption that would change their choice.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

Expect the first two fixtures to report `PASS` and the third `BLOCK`. The tests confirm the expected decisions and reject negative or non-integer measurements. Compare your additional result with the original tests and record why it belongs in the decision sheet. Complete the six-question quiz and keep the explanation of a plausible alternative that failed.

## Capstone Connection

Add the timed recovery exercise and missing-update calculation. Name the person who accepts the recovery result and identify who controls recovery-side keys. Keep the work offline by default; any optional AWS exercise starts with explicit approval, region and budget limits, and a verified teardown inventory. This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
