# Secure Workload Identity, Secrets, and Network Paths

> A private inference workflow reads a model artifact, invokes a managed model, and calls a third-party regulator lookup through an approved connector.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 03](../../03-iam-and-temporary-credentials/docs/en.md), [Lesson 09](../../09-shared-responsibility/docs/en.md), [Lesson 70](../../70-agent-deployment-and-state/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 4.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A private inference workflow reads a model artifact, invokes a managed model, and calls a third-party regulator lookup through an approved connector. The engineer needs identity, network, and encryption controls that match each boundary. A proposal to use one administrator access key for all paths would make auditing and revocation difficult.

## The Concept

Use narrowly scoped workload roles and temporary credentials when supported. Grant actions on required resources and check both identity and resource policies, including cross-account constraints. A customer-managed KMS key adds an authorization requirement; access to S3 does not imply permission to decrypt with that key. Some model API access methods differ; select an appropriate IAM or supported Bedrock API-key method for the workload and evaluate expiration, rotation, scope and operational handling. Do not put keys into source code or prompt state.

Keep third-party secrets in Secrets Manager or an approved secure store and access them only from the connector that needs them. Use private paths such as applicable VPC endpoints where supported; check the service, Region, DNS and endpoint policy design before assuming traffic is private. A private network route does not authorize an action. Set encryption at rest and in transit according to the data contract, and retain appropriate CloudTrail or other access evidence without logging secret values.

The local model audits accepted grants. Two actions are required; every granted action beyond those two is counted as extra under this simple contract. The example gate accepts zero extras. Real IAM permissions can overlap, depend on conditions, and expand with wildcard resources. Counts cannot prove policy correctness by themselves. Review effective access, test explicitly denied scenarios, and verify whether a missing KMS or resource permission presents as a separate failure in your deployment.

## Common Traps

Do not treat network location as identity. Do not infer decryption rights from storage rights, or grant an entire service because one operation failed. A successful call that used broad inherited permissions is not valid evidence that the intended narrow role works.

## Interactive Lab

```figure
aws-mla-77-workload-identity-and-networking
```

Adjust **Granted actions (including required two)** and observe **extra granted actions**. The figure uses an illustrative
review limit of 0, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 3
python3 main.py 2
python3 main.py 16
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: What can still deny an S3 read of a customer-key-encrypted object?

S3 read access does not alone establish KMS authorization. Check key policy, grants or IAM alignment as appropriate for the request.

### Decision 2: What should store a connector's third-party credential?

Secrets Manager is designed for protected secret storage and controlled retrieval. Do not expose the credential through source code, prompts or indexes.

### Decision 3: What does a VPC endpoint not replace?

An endpoint can provide a network path. Each caller still needs authorized actions, and policy must enforce what they may do.

## Shipped Artifact

Copy [the decision card](../outputs/decision-card.md) into your own study
folder. Complete it from the evidence above, not from the final printed
decision alone. Record one rejected alternative and explain when it would
become a better fit. Name the owner who will verify the production assumption,
the metric that owner should collect, and the evidence needed to revisit the
decision. Keep example record IDs and measurements separate from production
records; this local exercise needs no account, keys, or private data.

## Verify It

```bash
python3 -m unittest discover -s tests -v
```

Check your card against your prediction and the simulator's output. An exact
match at the limit is accepted in this exercise. If your design requires
margin, document a stricter acceptance criterion rather than claiming the
simulator already enforces it. Passing the unit tests confirms only the
behavior of the supplied local model. Before implementing the decision in AWS,
verify the service-specific constraints using the linked documentation.

## Capstone Connection

Carry the completed card into lesson 79 as an example of a release decision
backed by evidence. In the capstone, distinguish locally simulated evidence
from observations measured in a deployed environment. A decision that needs
live evidence should remain pending until a responsible owner records it.

## Further Reading

- [AWS MLA-C02 exam guide](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)
- [AWS technical documentation](https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html)
