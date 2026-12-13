# Design a GenAI Solution from Requirements

> Every architecture decision should trace back to a stated constraint, or it is a guess.

**Type:** Build
**Languages:** Python
**Prerequisites:** [06](../../06-bedrock-fundamentals/docs/en.md), [10](../../10-aip-exam-blueprint-and-route/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Turn business goals into measurable functional and nonfunctional requirements
- Trace each hard constraint to a concrete AWS component decision
- Design a proof of concept on Amazon Bedrock with a baseline and success threshold
- Review a design against the Well-Architected Generative AI Lens
- Reject designs that violate data classification or residency constraints

## The Concept

Task 1.1 of the guide asks you to analyze requirements and design generative AI solutions. In exam scenarios that means reading a business request, such as "summarize claim files for adjusters", and producing a design whose every major choice is justified by a requirement. A design that names Amazon Bedrock, a Knowledge Base, and Lambda without explaining why is a list of services, not an architecture.

Separate requirements into three groups. Functional requirements describe what the system produces: a summary, an answer with citations, an action taken in a ticketing system. Quality requirements describe how good the output must be: factual accuracy against source files, citation coverage, refusal behavior. Operational constraints describe the envelope: latency at the 95th percentile, monthly cost ceiling, data classification, residency, availability, and audit retention. Professional scenarios are usually decided by the operational constraints, so record them as numbers or enumerations rather than adjectives.

## Trace constraints to components

Write a decision table. For each constraint, record the component or setting that satisfies it and the evidence you will collect.

| Constraint | Decision | Evidence |
|---|---|---|
| Confidential claim data | Bedrock through an interface VPC endpoint (AWS PrivateLink), no public egress | VPC endpoint policy, flow logs |
| Data stays in the EU | Regional endpoint or EU geographic inference profile only | Region list in IaC, invocation logs |
| p95 latency under 4 s | Streaming response, smaller model for first draft | Load test report |
| Budget USD 3,000 per month | Token budget per request and per tenant | Cost projection, CloudWatch metrics |

A constraint without a decision is a gap. A decision without a constraint is often accidental complexity: a vector store added "for later", or a second model nobody needs.

### Proof of concept on Bedrock

A proof of concept should answer one risky question cheaply: can a candidate model, with the proposed prompt and context, meet the quality threshold on representative data? Fix the evaluation set before you start (for example 50 anonymized claims with reference summaries), choose the metric (rubric score, citation accuracy), measure a baseline (the current manual process or a simple prompt), and state the success threshold in advance. Run the same set against two or three Bedrock models through the Converse API so that model changes do not require code changes. Record token counts and latency for each run; they feed the cost projection.

A proof of concept that only shows a few hand-picked good answers is a demo. The exam favors options that measure against a fixed dataset and a threshold.

### Standardize with the Generative AI Lens

The AWS Well-Architected Framework has a Generative AI Lens that applies the six pillars to generative workloads: operational excellence, security, reliability, performance efficiency, cost optimization, and sustainability. Use it as a review checklist at design time. Typical findings: no fallback when a model is throttled (reliability), prompts stored inline in code (operational excellence), no per-tenant token limits (cost), and broad IAM on model invocation (security). Record a finding or an explicit "reviewed, no action" for each pillar so reviewers see that nothing was skipped.

### Reusable components

When several teams build similar assistants, standardize the pieces that should not vary: a model invocation wrapper with retries and logging, a prompt registry, a guardrail configuration, and an evaluation harness. Teams then vary only the prompts, data sources, and tools. This reduces review load and makes governance controls apply everywhere.

## Common traps

- Choosing a design that satisfies quality but silently sends confidential data over the public internet.
- Treating a geographic or global inference profile as compatible with a strict single-country residency rule without checking where requests can be routed.
- Declaring success from a proof of concept without a baseline, so nobody knows whether the model improved anything.

## Interactive Lab

```figure
aws-11-genai-solution-design
```

The Design decision trace figure is a scenario selector. Pick each proposed component option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Rewrite the reference design for a different request: an internal HR policy assistant with a 2-second p95 latency target and data classified as internal. Change the decisions, then run the checker. Next, remove the PrivateLink decision while keeping the classification at confidential and confirm the checker blocks the design.

## Shipped Artifact

Start from [`outputs/design-record.json`](../outputs/design-record.json). It holds the requirements, the constraint-to-decision table, the proof-of-concept plan, and a lens review. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/11-genai-solution-design
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker traces every constraint to a decision and checks the proof of concept and lens review. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) starts from a design record in this shape. Every capstone component should appear in its decision table.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Well-Architected Generative AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html)
- [Use interface VPC endpoints with Amazon Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/usingVPC.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
