# CloudFormation and safe provisioning

> A small CloudFormation update to a model-serving stack would replace its stateful retrieval metadata database. Review the change set instead of assuming an inference deployment cannot affect stored data.

**Type:** Build
**Languages:** Python
**Prerequisites:** Backup, restore, and disaster recovery
**Time:** ~35 min

## Learning Objectives

- Explain CloudFormation change sets and drift using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Review the launch template and weight-loading bootstrap separately from the database replacement. Prove that the previous model version can use the restored metadata before approving an update that changes both serving and state.

CloudFormation models resources and their dependencies as a stack. A change set previews supported resource actions before execution, including possible replacement. It does not promise deployment success: IAM, quotas and service validations still apply at execution. When replacement is conditional, investigate the property and dependency rather than assuming no interruption.

Drift detection compares actual supported, explicitly configured properties against the stack template and parameters. Not every resource or property supports drift detection. A manual hotfix can be a deliberate exception, but leaving it unexplained allows future deployments to undo the intended state. Reconcile as code or remove the change under an approved plan.

Stateful resources need special review. DeletionPolicy addresses deletion from a stack or removal of a resource definition; UpdateReplacePolicy governs what happens to the old physical resource when a stack update replaces it. Retaining a resource is not the same as backing it up; plan logical recovery, ownership, cost and disposal.

## Interactive Lab

```figure
aws-205-cloudformation-and-safe-provisioning
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Manual inference security group hotfix | `[true,false,false,false]` | reconcile drift |
| Retrieval database replacement without a drill | `[false,true,true,false]` | require recovery proof |
| Retrieval database replacement with restore proof | `[false,true,true,true]` | review for execution |
| Stateless inference worker replacement | `[false,true,false,false]` | review for execution |
| In-place retrieval database change | `[false,false,true,false]` | review for execution |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Draw up a change for one stateless worker and one durable store. In the preview, the worker is replaced while the store updates in place. Compare with a different change that reverses those actions. The durable replacement calls for proof of data recovery; both changes still require quorum, dependency and capacity review.

Record an approved manual override separately from unexpected drift. Explore how a template update that omits the override would affect the next rollout. Design a cleanup decision for any deliberately retained physical resource.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/205-cloudformation-and-safe-provisioning/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 3](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain3.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
