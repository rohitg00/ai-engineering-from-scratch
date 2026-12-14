# CloudOps operator workflow

> The embedding queue for a retrieval-augmented generation (RAG) app falls behind after a model release. Answers are still fast, but new documents cannot be retrieved.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~35 min

## Learning Objectives

- Explain exam guide and operational evidence using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Correlate the embedding model version and deployment time with the oldest SQS message and the newest searchable source version. If only the embedding workers lag, isolate that release before adding generation capacity.

Start with customer impact. Record the affected account, Region, route or queue, the first known bad timestamp in UTC, and how you measured it. A spike in queue age accompanied by ordinary request volume has a different interpretation from the same spike during a burst. Ask what healthy looked like before comparing signals.

Separate workload telemetry from change history. CloudWatch supplies metrics, logs and alarms; CloudTrail records supported account activity such as many control-plane API calls. An event around the time of degradation is a lead rather than proof: compare affected and unaffected partitions, and check that the caller and resource match the incident.

Register against SOA-C03, not the similarly named SysOps Administrator SOA-C02. The official guide lists five domains and 50 scored plus 15 unscored items; the overall passing scaled score is 720. AWS lists 130 minutes, 65 total questions and a 150 USD list price. The 22/22/22/16/18 weights apply to scored content, not to what you can identify while sitting the exam. Practice scores here are raw, not AWS scores.

## Interactive Lab

```figure
aws-200-cloudops-operator-workflow
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Embedding queue at baseline | `[false,false,false]` | baseline |
| Embedding queue ages after a model release | `[true,true,true]` | correlate |
| Embedding worker errors without a release | `[true,false,true]` | triage |
| One slow embedding request | `[true,false,false]` | observe |
| Release and alarm without retrieval impact | `[false,true,true]` | baseline |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Restore the incident timeline from three records: client latency rose at 13:06, configuration changed at 13:00, and a dependency started throttling at 13:04. The account and Region match on two records, but the change is for a different queue. Which is stronger evidence? The dependency throttle is a better lead, not a confirmed cause. Prove it by comparing worker requests for the affected queue with a healthy queue using the same dependency.

Change the timeline so the API event does affect the queue, but clients reported slow results three minutes before the mutation. Your handoff should not call that mutation the initiating cause; it may still amplify the problem. Explain which comparison would test amplification.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/200-cloudops-operator-workflow/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 exam guide](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
