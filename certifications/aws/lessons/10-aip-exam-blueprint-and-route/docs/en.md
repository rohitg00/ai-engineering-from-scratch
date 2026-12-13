# Read the AIP-C01 Blueprint and Plan the Route

> A professional exam rewards judgment across five weighted domains, so plan study time from the weights and your own gaps.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [00](../../00-exam-guides-and-versions/docs/en.md), [01](../../01-aws-service-glossary/docs/en.md)
**Time:** ~45 minutes

## Learning Objectives

- State the AIP-C01 exam facts that shape preparation: items, timing, scoring, and question types
- Map the five content domains and their weights to the lessons in this route
- Separate in-scope integration work from the out-of-scope model training topics
- Build a study plan that weights hours by domain share and diagnostic gaps
- Record the guide version and verification date in your own plan

## The Concept

AWS Certified Generative AI Developer - Professional, exam code AIP-C01, validates that a developer can put foundation models (FMs) into production applications on AWS. The guide describes a candidate with roughly two years of building production applications on AWS or with open-source technology, general AI/ML or data engineering experience, and at least one year of hands-on generative AI implementation. That profile matters: the exam assumes you already know Lambda, IAM, API Gateway, and CloudWatch, and asks how to combine them with Amazon Bedrock, retrieval, agents, and safety controls.

The exam has 75 questions in 180 minutes. Sixty-five are scored and ten are unscored items that AWS uses to evaluate future content; you cannot tell which is which, so treat every item as scored. Questions are multiple choice (one correct answer from four) or multiple response (two or more correct answers from five or more). Results use a scaled score from 100 to 1,000 with a passing score of 750, and the exam is compensatory: you pass on the overall score, not on each domain. The fee for professional exams is USD 300.

## Five domains, one route

| Domain | Weight | Route lessons |
|---|---:|---|
| 1. Foundation Model Integration, Data Management, and Compliance | 31% | 11-19 |
| 2. Implementation and Integration | 26% | 20-26 |
| 3. AI Safety, Security, and Governance | 20% | 27-30 |
| 4. Operational Efficiency and Optimization for GenAI Applications | 12% | 31-34 |
| 5. Testing, Validation, and Troubleshooting | 11% | 35-37 |

Lesson 38 covers scenario strategy and mock review across all domains. Lesson 39 is the capstone. It combines a Strands agent, an MCP tool, AgentCore hosting, Guardrails, and evaluation into one evidence packet.

Domain 1 is the largest because most production failures start with design, model choice, data quality, retrieval, and prompts. Domain 2 covers agents, MCP tools, deployment, enterprise integration, and API patterns. Domain 3 covers guardrails, privacy, governance, and responsible AI. Domains 4 and 5 are smaller but appear as constraints inside many scenarios: a question about retrieval may hinge on latency or on how you would detect a regression.

### What is not on the exam

The guide lists model development and training, advanced ML techniques, data engineering, and feature engineering as out of scope. Fine-tuning still appears, but as a lifecycle decision: when to customize, how to deploy and roll back an adapter, not how to write a training loop. If a practice scenario leads you into gradient math, you have drifted from the blueprint.

### How scenarios are written

Professional items are long. A typical stem gives a business goal, two or three hard constraints (data residency, latency, cost ceiling, audit), and four plausible designs. Read the constraints first, eliminate designs that violate any one of them, then choose between the remaining options on operational cost. The phrase "with the LEAST operational overhead" usually favors a managed capability (Knowledge Bases, Guardrails, AgentCore) over self-built code when both satisfy the constraints.

### Service names

The exam uses short names, such as Amazon SNS, for services whose full names include an abbreviation, and the in-exam Help shows the mapping. The shared [AWS service glossary](../../01-aws-service-glossary/docs/en.md) lists the names this route uses. AWS added Amazon Bedrock AgentCore when the standard version replaced the beta in March 2026, so older study material that predates AgentCore is incomplete for this exam.

## Plan from weights and gaps

Start with the diagnostic for this track. Then distribute your hours: begin from each domain's weight, add time where your diagnostic score is low, and never let a domain fall far below its weight share, because a compensatory exam still needs points from every area. The lab below enforces those rules on a JSON plan.

## Interactive Lab

```figure
aws-10-aip-exam-blueprint-and-route
```

The AIP-C01 study-hour split figure is a scenario selector. Pick each diagnostic result option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Take the track diagnostic, then copy the reference plan and replace each `diagnostic` score with your own result as a fraction between 0 and 1. Adjust `hours` until the checker passes. Then reduce `total_hours` by a third and redistribute; note which domain you would protect first and why.

## Shipped Artifact

Start from [`outputs/study-plan.json`](../outputs/study-plan.json). It records the verified exam facts, the guide version, and an hours allocation per domain. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/10-aip-exam-blueprint-and-route
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker confirms the exam facts, that hours add up, and that no weak domain is starved. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The capstone in [lesson 39](../../39-agentcore-agent-capstone/docs/en.md) asks for an evidence packet. Keep this plan beside it so you can show which domains each piece of evidence covers.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [AWS Certified Generative AI Developer - Professional](https://aws.amazon.com/certification/certified-generative-ai-developer-professional/)
- [AWS Certification exam pricing](https://aws.amazon.com/certification/policies/before-testing/)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
