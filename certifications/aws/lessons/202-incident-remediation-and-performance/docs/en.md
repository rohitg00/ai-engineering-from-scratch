# Incident remediation and performance

> Embedding workers fall behind while EC2 CPU stays low. Weights and tokenized shards are read from EBS, whose I/O is saturated. Adding a GPU would not fix a starved input path.

**Type:** Build
**Languages:** Python
**Prerequisites:** CloudWatch metrics, logs, and alarms
**Time:** ~35 min

## Learning Objectives

- Explain runbooks and bottleneck evidence using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Compare tokenizer CPU, EBS throughput and metadata database connection saturation before adding accelerator capacity. Verify that oldest-message age declines and new documents become retrievable after the fix.

Start with demand, latency, errors and saturation together. Align units, intervals and the resource scope; compare queue age with successful completions and event arrival rates. EBS gp3 provisions IOPS and throughput independently of storage size within its limits. A high provisioned value is not evidence you reached it: confirm volume and instance constraints before changing either.

For a database, connection pressure is distinct from storage or CPU pressure. Inspect connections, waits and query symptoms. RDS Proxy can pool connections for supported engines; it does not make a slow query cheap. Compute Optimizer recommendations are inputs to a sizing decision, not incident proof or permission to change production.

A CloudWatch alarm state change can be routed through EventBridge to controlled workflows; Systems Manager Automation provides runbooks for operational actions. Scope the execution role, require approvals for high-impact steps, use a bounded target set and record the final verification. Make a replay safe: retrying an already completed action should not add more damage.

## Interactive Lab

```figure
aws-202-incident-remediation-and-performance
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Embedding queue within freshness objective | `[30,95,40,40]` | observe |
| Model input volume saturated | `[120,35,95,50]` | storage |
| Tokenizer CPU saturated | `[120,93,50,48]` | compute |
| Retrieval metadata connections saturated | `[120,44,42,96]` | database |
| Tokenizer CPU and input volume saturated | `[120,94,95,30]` | investigate |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Start with a burst that raises queue age but leaves CPU, storage and database connections below their thresholds. The fixture says investigate, not scale blindly. Measure throughput per worker and API throttling; a downstream rate limit will not improve simply because more workers retry. After a bounded change, compare completions and oldest-message age against the same baseline.

Next set both volume I/O and CPU high. Separate when each signal crossed its threshold and which dependency the slow handlers awaited. Explain why replacing instances might temporarily drain one queue without fixing the longer-term limit.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/202-incident-remediation-and-performance/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 1](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
