# DNS and content delivery

> After inference failover, some clients still resolve the old gateway and others receive an obsolete public model manifest from CloudFront. DNS and edge TTLs are independent.

**Type:** Build
**Languages:** Python
**Prerequisites:** VPC connectivity and troubleshooting
**Time:** ~35 min

## Learning Objectives

- Explain Route 53 health and CloudFront cache behavior using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Check the versioned static manifest through CloudFront. On the inference path, verify the model version with an uncached synthetic request. Invalidating the manifest does not change which model is behind the gateway; do not cache private prompts or answers.

Route 53 routing policies determine which records are returned for a query. Failover routing can use health evaluation to prefer a healthy endpoint; clients may continue using earlier answers until applicable caches expire. Trace authoritative answers and resolver answers separately. For private DNS, confirm hosted zone association and where the query was resolved.

CloudFront cache keys decide which requests can share a cached response. Include request values that change the representation, such as a query value used by the origin when applicable; exclude irrelevant values that fragment cache space. For personalized responses, choose cache behavior deliberately so identities do not accidentally share private content.

Inspect response cache headers, path patterns and origin responses before invalidating. An invalidation clears eligible objects from CloudFront caches but does not erase already cached copies in browsers. Versioned object names provide predictable asset rolls and keep a rollback path; check origin authorization separately if a cache miss returns an error.

## Interactive Lab

```figure
aws-210-dns-and-content-delivery
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Authoritative record points to old inference gateway | `[false,false,false,true]` | inspect authoritative DNS |
| Resolver caches the old inference endpoint | `[true,false,false,true]` | inspect resolver cache |
| Edge caches a stale public model manifest | `[true,true,false,true]` | inspect edge cache |
| Origin serves the old model manifest | `[true,true,false,false]` | inspect origin response |
| Gateway and model manifest agree | `[true,true,true,true]` | verify client response |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Represent a correct authoritative answer, stale resolver, fresh origin and stale edge response. The model points first to the resolver. Continue after the DNS layer agrees, because a separate edge problem remains. Record the path, cache key inputs and response version when comparing edge and origin.

Next make the origin stale and observe why invalidating the edge before updating the origin fails a new client. Give versioned assets their own check and consider whether direct private origin access is available to the authorized responder.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/210-dns-and-content-delivery/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 5](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain5.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
