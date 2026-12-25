# Backup, restore, and disaster recovery

> A RAG ingestion job corrupts retrieval metadata at 14:00. The latest validated recovery point is fifteen minutes old. A restored RDS instance is not a working retrieval service until it can resolve document IDs against retained S3 source versions.

**Type:** Build
**Languages:** Python
**Prerequisites:** Elasticity and high availability
**Time:** ~35 min

## Learning Objectives

- Explain AWS Backup, RDS recovery, and RPO/RTO using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Use a known document to verify the restored metadata, object version and search result. If the embedding model changed, verify index compatibility or budget the re-embedding run into recovery time; database availability alone does not end the RTO clock.

Recovery point objective (RPO) limits tolerable data loss measured in time; recovery time objective (RTO) limits service outage time. Compute the age of the latest usable recovery point relative to the incident, and time the complete restore including dependencies and application validation. A fresh but invalid snapshot does not satisfy RPO.

AWS Backup can orchestrate retention and copies for supported resources. Verify support for the resource and Region, the vault and key policies, and whether the destination can actually restore independently. An RDS point-in-time restore creates a new DB instance, so credentials, endpoints, routing and cutover are part of the drill. Restoring in isolation is safer than replacing the only known source.

Choose a disaster recovery posture from evidence. Backup and restore can be economical but rebuilding infrastructure takes time. Pilot light keeps core components ready. Warm standby keeps a functional reduced-capacity copy. A multi-site design raises ongoing cost and operational complexity; it still needs data consistency and failback planning.

## Interactive Lab

```figure
aws-204-backup-restore-and-disaster-recovery
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| RAG restore meets both objectives | `[15,60,true,15,60]` | objectives met |
| Too much ingestion progress lost | `[16,30,true,15,60]` | RPO |
| Retrieval becomes usable too late | `[5,65,true,15,60]` | RTO |
| Both RAG recovery bounds missed | `[20,90,true,15,60]` | RPO + RTO |
| Known document cannot be retrieved | `[1,10,false,15,60]` | invalid restore |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Set the incident to 14:30 UTC and recovery point to 14:12 UTC. The recovery point age is 18 minutes. If the recovery service becomes usable at 15:06, elapsed outage time is 36 minutes. With a 15-minute RPO and 60-minute RTO, only RPO is missed, unless a read or integrity check fails and invalidates the restore.

Change the exercise so copying the backup succeeds but decryption in the recovery account fails. Do not measure RTO until usable service actually returns. Record which restoration dependency requires a separate permission check before the next drill.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/204-backup-restore-and-disaster-recovery/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 2](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain2.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
