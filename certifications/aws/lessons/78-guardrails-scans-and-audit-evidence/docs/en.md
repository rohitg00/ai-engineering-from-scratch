# Apply Guardrails and Collect Security Release Evidence

> A managed-model application handles customer policy questions.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Lesson 72](../../72-release-gates-for-ml-and-ai/docs/en.md), [Lesson 77](../../77-workload-identity-and-networking/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- Identify the requirement that drives the decision for MLA-C02 task 4.3.
- Distinguish the recommended AWS design from a plausible alternative.
- Use a local model to predict the outcome at the acceptance boundary.
- Ship a decision record with evidence and a verification trigger.

## The Problem

A managed-model application handles customer policy questions. Its CI job packages a container and runs basic tests. Risk owners also need data protection, auditable release evidence, and a documented fallback when the assistant cannot provide a safe or grounded answer.

## The Concept

Apply controls at multiple points: constrain what data enters model context, scope roles and tool permissions, validate output before side effects, and set service-specific safeguards. Bedrock Guardrails can enforce supported content or sensitive-information controls in the appropriate invocation path. Verify that the application actually uses the configured version and test the expected deny, mask or fallback behavior. Guardrails do not replace authorization, data retention controls, or the application's output contract.

CI/CD should scan source and artifacts as appropriate: Inspector can scan supported workloads and images, including supported ECR integration paths. Establish the blocking threshold, exceptions with owners and expiration, and verifiable linkage to the exact package digest. A successful scan of an earlier image does not apply automatically to a new digest. Record who or what authorized the promotion, the policy version evaluated and where the evidence is retained.

The local exercise lets the learner enter the unresolved blocking findings observed in the reviewed artifact. The gate accepts zero. Do not treat this count as an actual scan, an exhaustive vulnerability result, or proof that a service is safe. Test a known blocking fixture and a permitted case before enabling automated promotion. Separate qualifying exceptions from silently skipped checks, and do not paste secrets or private prompts into the evidence record.

## Common Traps

Do not equate a guardrail's block with successful task completion; provide a truthful fallback. A clean report without artifact identity may cover a different build. Logs useful for audit should record policy outcomes without turning the audit trail into a copy of confidential prompts.

## Interactive Lab

```figure
aws-mla-78-guardrails-scans-and-audit-evidence
```

Adjust **Unresolved blocking findings** and observe **release blockers**. The figure uses an illustrative
review limit of 0, not a service quota, a pricing claim, or a recommended
production default. Before moving the control, write down whether increasing
it should help or hurt this design. Then check the starting point and the
two endpoints. If moving the slider does not change the disposition, find a
different input before deciding that the limit is irrelevant.

## Practice Lab

From this lesson's `code/` directory:

```bash
python3 main.py 1
python3 main.py 0
python3 main.py 12
```

The program prints the measured value and whether it is at or below the
exercise limit. This is a local decision aid, not an implementation of any
AWS API. Record the input, result, units, and decision for each run. Choose an
additional test input close to the limit and predict its output before running
it. The arithmetic intentionally holds other inputs fixed so you can isolate
the effect; real workload measurements can invalidate that assumption.

### Decision 1: What should an application do after a required response safeguard blocks output?

A truthful fallback protects the intended boundary and informs the caller. Repackaging or bypassing the blocked response defeats the safeguard.

### Decision 2: What still enforces who may invoke an external write tool?

Content controls and vulnerability scans do not grant authority. Enforce the write permission independently at the relevant application and service boundaries.

### Decision 3: What should an exception record include?

A bounded and expiring exception makes the tradeoff auditable and reviewable. It must not waive controls for unrelated releases.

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
- [AWS technical documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails.html)
