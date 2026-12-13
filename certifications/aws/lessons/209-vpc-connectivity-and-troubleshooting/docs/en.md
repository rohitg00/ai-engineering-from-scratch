# VPC connectivity and troubleshooting

> A private RAG API resolves its EC2-hosted embedding endpoint, but TCP requests receive no replies. Prove the path and listener independently before investigating model latency or scaling.

**Type:** Build
**Languages:** Python
**Prerequisites:** Data protection and key operations
**Time:** ~35 min

## Learning Objectives

- Explain VPC routes, security groups, and network ACLs using the reported operating conditions.
- Separate an observation from the decision it supports.
- Run a deterministic decision model and test a boundary case.
- Record a scoped action, a stop condition, and independent verification.

## Work the signal

Trace from the API subnet to the embedding service port and back to the client ephemeral port. A successful connection only proves transport; submit a synthetic input and check the expected embedding shape and model version.

A subnet route table selects a target by destination, preferring the longest prefix. Check the actual subnet association and reverse path as well as the forward path. A public NAT gateway enables outbound connections for private IPv4 workloads when routes and Internet gateway placement are correct; it does not allow arbitrary unsolicited inbound connections.

Security groups are stateful: allowed connections get return traffic without a separate reverse-direction rule for that connection. Network ACLs are stateless and are evaluated in order; both directions need a match, including applicable client ephemeral ports. Do not widen both controls when a precise reverse-direction rule is missing.

Reachability Analyzer evaluates supported network paths based on configuration; it does not send packets or test a listener. VPC Flow Logs provide traffic observations with fields such as addresses, action and interface, not packet payloads. Use packet-free configuration analysis to narrow blockers, then confirm actual protocol or application behavior independently.

## Interactive Lab

```figure
aws-209-vpc-connectivity-and-troubleshooting
```

Before selecting an option, write down the exact decision you expect. Contrast the first two displayed cases, then select the last one. Describe which input would change your answer without changing the other inputs. Use the following table to map each visible scenario to its local fixture and decision; these values are synthetic, not extracted from an AWS account.

| Case | Inputs (in function argument order) | Local result |
|---|---|---|
| Wrong RAG subnet association | `[false,true,true,true,true]` | route |
| Embedding listener port blocked | `[true,false,true,true,true]` | security group |
| Forward embedding request denied | `[true,true,false,true,true]` | forward ACL |
| Return ephemeral ports blocked | `[true,true,true,false,true]` | return ACL |
| No embedding process accepts the port | `[true,true,true,true,false]` | listener |
| Network and embedding listener appear ready | `[true,true,true,true,true]` | test the application |

An incident decision may be provisional. If two observations disagree, keep the conflicting observations in the record and explain what would make you change the decision. The figure exposes one decision at a time; you still have to identify which incident measurements actually support its selected inputs.

## Practice Lab

From this lesson's directory, run the Python demo. No credentials, SDK, network connection, or AWS resources are needed. The runner prints the output of the function for each synthetic case, in the order shown above. Inspect the declaration of decide in code/main.py for the names and order of the inputs.

```bash
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Start with an allowed forward path and a blocked return ACL. The observed symptom is a repeated timeout rather than a successful handshake. Correct the minimal return rule in your fixture and then simulate a listener that does not accept the connection. A changed symptom is evidence you passed one gate, not proof every gate now works.

Make both route and group invalid. Correct only the route and observe the next blocker. Describe why a configuration analyzer may help locate a blocker but cannot certify service behavior just because a path has no configuration blocks.

Add your own fixture to a scratch copy and vary a single input. Include its expected decision before running the code; a test that merely writes the observed value into the assertion proves nothing about your reasoning. Use a second case to record what the simulator deliberately does not evaluate.

## Shipped Artifact

Use the [decision record](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/209-vpc-connectivity-and-troubleshooting/outputs/decision-record.md) as a starting point. Save a learner-owned copy under learning-artifacts/aws/ with synthetic resource labels. Write down the unit, time window, and scope of each observation. Where a fixture tells you to investigate instead of acting, name the observation that would have to change before you could approve an action.

A reviewer should be able to tell what ran, what was declined, and whether any mutation needs reversal. Give an owner and an expiry or review time to temporary changes. Do not save credentials, real account identifiers, customer data, or private logs in a training record.

## Verify It

Re-run the tests and compare your custom case against both the expected decision and the original fixtures. Then read your artifact as the next operator: could you identify the assumed fault and verify recovery without asking the first operator to repeat the investigation? Replace vague outcomes like “it looks fine” with an observable check and a time window. Keep a negative result when it reveals that a plausible action did not solve the reported symptom.

## Capstone Connection

Bring this decision record to [the incident capstone](https://aiengineeringfromscratch.com/lesson?path=certifications/aws/lessons/219-cloudops-incident-capstone). The full handoff should account for evidence, rollback, workload recovery, and a check representative of affected clients. Use this lesson's signal and the other evidence in the incident before claiming the issue is closed.

## Source

See the official [SOA-C03 content domain 5](https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03-domain5.html). The examples, decisions, and practice questions are independent of AWS and do not reproduce exam material.
