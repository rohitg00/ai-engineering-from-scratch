# CloudOps incident capstone

> A RAG release swaps the embedding model and updates the GPU inference fleet. New documents stop appearing in search, only one zone has ready targets, and some clients still reach the old gateway. A failed restore drill makes rolling back the retrieval metadata unsafe.

**Type:** Build
**Languages:** Python
**Prerequisites:** DNS and content delivery
**Time:** ~35 min

## Learning Objectives

- Explain incident handoff and recovery verification using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Bring one synthetic document with a known answer and source version. Verify retrieval freshness and citation correctness against the expected model and index pair before restoring traffic. Repeat the probe through the affected client path and measure accelerator spend per successful answer before returning to steady-state capacity.

Build a timeline with the earliest customer symptom, CloudWatch evidence and a matching CloudTrail change record. Record affected and unaffected scopes. A CloudFormation update might have changed capacity or connectivity; a DNS cache can preserve the old endpoint after you revert a change. Tie every proposed action to an observation that would disprove the diagnosis.

Before rollback, identify whether state was changed and what can be restored. Use validated RPO and RTO evidence, not a backup job status. Reduce blast radius with a small rollout or rollback batch before restoring ordinary traffic. Do not grant broad access to compensate for uncertainty; record the role and recovery actions necessary for the operation.

Your handoff should say what changed, what evidence made it safe to continue, and what still needs observation. Verify the impacted client path and the health of each Availability Zone, then record negative results and residual risks. Include a stop condition, an independent check and an owner for cleanup. An incident is not closed merely because a runbook reports success.

## Interactive Lab

```figure
aws-219-cloudops-incident-capstone
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| RAG incident lacks a validated timeline | `[false,false,false,false,false]` | collect incident evidence |
| Retrieval rollback lacks compatible restore proof | `[true,false,false,false,false]` | validate recovery or rollback |
| Rollback ran but new documents are not retrievable | `[true,true,false,false,false]` | continue workload verification |
| Only an internal RAG probe succeeded | `[true,true,true,false,true]` | seek independent verification |
| Client citation probe and second observer agree | `[true,true,true,true,true]` | close with evidence |
| Answers are fast but cite the wrong source version | `[true,true,true,true,false]` | continue workload verification |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Take the incident in two passes. First prepare a no-mutation plan: inventory the impacted account and Region, measure queue age, inspect readiness in each zone, and correlate the deployment. Then prepare a reversible action with a canary, a window and a stop condition. Include one result that would make you abandon the leading hypothesis.

Use this synthetic drill: the expected source is `policy-v3`; its earlier revision `policy-v2` has a different answer. A rollback drops p95 below 800 ms and an internal probe finds `policy-v3`, but a client on the old gateway cites `policy-v2`. Mark the citation check failed even if the HTTP response succeeds. Record which gateway, model and index each probe reached, and rerun it from the affected client path before handing off. In the final handoff, separate confirmed recovery from remaining risks, owners and follow-up times.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/219-cloudops-incident-capstone/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

The capstone uses this lesson to decide when the on-call engineer can hand back alert ownership. The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 1](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain1.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
