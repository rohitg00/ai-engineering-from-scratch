# Systems Manager and staged rollouts

> A GPU runtime patch exits successfully but the canary model worker can no longer generate tokens. Systems Manager rollout evidence must include an inference probe, not just command exit codes.

**Type:** Build
**Languages:** Python
**Prerequisites:** CloudFormation and safe provisioning
**Time:** ~35 min

## Learning Objectives

- Explain Systems Manager automation and rollout evidence using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Use a fixed synthetic input and check model version, expected output and latency. Stop on a failed invocation even when the patch succeeds; check the active execution key so duplicate triggers cannot start a second patch run.

Systems Manager Run Command can perform operations on managed nodes; Automation orchestrates multi-step runbooks. Maintenance Windows define periods for scheduled potentially disruptive actions, and Patch Manager evaluates and applies patches according to configured rules. Check node registration, agent health, service access and permissions before assuming a command failure describes the package.

Rate controls such as maximum concurrency and maximum errors constrain fan-out. Already executing commands can finish after an error threshold prevents starting more. Use a small representative canary, measure workload health after node-level completion, and wait long enough to observe traffic. Label target sets and exclusion conditions rather than relying on a hand-copied instance list.

Container tasks and pods introduce a separate convergence loop. ECS deployments can use deployment failure detection and rollback to a previous completed deployment when configured; workloads still need health checks and a usable previous version. For EKS, distinguish pod readiness, node availability and container image pull failures before increasing replica count.

## Interactive Lab

```figure
aws-206-systems-manager-and-staged-rollouts
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Healthy inference canary and no errors | `[true,0,2,false]` | advance batch |
| Patch succeeds but model canary fails | `[false,0,2,false]` | stop rollout |
| GPU patch error limit reached | `[true,2,2,false]` | stop rollout |
| GPU patch still within the local gate | `[true,1,2,false]` | advance batch |
| Duplicate GPU rollout already active | `[true,0,2,true]` | deduplicate |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

A patch job reports success on one host but end-to-end checks return errors. Mark the canary unhealthy and show that a wider rollout stops. If the job starts twice, try the same operation key and identify how a launcher would detect the active run. The local model does not simulate distributed locking, so your design should name the durable place to record that key.

Add a successful batch with errors just below the limit, then compare it with the exact limit. Write an operator note that separates the lab's stop threshold from Systems Manager rate-control behavior for already-running work.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/206-systems-manager-and-staged-rollouts/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 3](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain3.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
