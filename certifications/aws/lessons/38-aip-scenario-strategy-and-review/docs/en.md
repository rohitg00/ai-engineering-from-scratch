# Read AIP-C01 Scenarios and Review Weak Domains

> Professional questions reward the option that meets every stated constraint with the least effort, not the one with the most services.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [10](../../10-aip-exam-blueprint-and-route/docs/en.md), [37](../../37-troubleshooting-genai-applications/docs/en.md)
**Time:** ~50 minutes

## Learning Objectives

- Extract the deciding constraint from a long scenario before reading the options
- Eliminate options that violate a constraint or add unneeded operational effort
- Handle multiple-response items by judging each option independently
- Pace a 180-minute, 75-item exam with flag-and-return
- Turn mock results into a targeted review plan by domain and task

## The Concept

AIP-C01 has 75 items in 180 minutes, including 10 unscored items you cannot identify, so treat every item as scored. Items are multiple choice (one correct answer) or multiple response (two or more correct answers from five or more options). Unanswered items count as wrong, so answer everything. The passing scaled score is 750 out of 1,000. This lesson turns the technical content of the route into a repeatable way of reading scenarios and reviewing results. It does not reproduce exam items; all practice items in this curriculum are original.

## Read for the deciding constraint

Professional scenarios are long. Most of the text is context; one or two phrases decide the answer. Before reading the options, write down:

- **The goal:** what must the solution do?
- **Hard constraints:** data residency, no public internet, PII, latency target, budget, existing systems.
- **The optimization phrase:** "least operational overhead", "most cost-effective", "lowest latency", "minimal code changes". This phrase usually separates two otherwise valid options.

## Eliminate, then choose

Remove options that break a hard constraint: a public endpoint when traffic must stay private, a global profile when data must stay in the EU, fine-tuning when facts change daily. Then compare what is left on the optimization phrase. Managed features usually win "least operational overhead": Knowledge Bases over a hand-built ingestion pipeline, Guardrails over custom filters, RetrieveAndGenerate over custom orchestration when it meets the need, AgentCore Gateway over writing an MCP server for an existing Lambda function. Watch for options that are correct but solve a different problem than the one asked.

## Multiple response

Judge each option on its own as true or false for the scenario. Do not pick the "best two" by comparing them with each other; pick every option that is correct. The item states how many to choose. Read the stem again before submitting.

## Pacing

180 minutes for 75 items gives 2.4 minutes per item. Do a first pass at about 2 minutes per item, flag anything that takes longer, and return with the remaining time. Long scenarios often go faster on the second read once the deciding phrase is clear.

## Review by domain and task

After each mock, record for each missed item the domain, task statement, the constraint you missed, and the lesson that covers it. Use the study-plan rule from [lesson 10](../../10-aip-exam-blueprint-and-route/docs/en.md): weak domains get at least their weighted share of review time. A domain is weak when its raw score is under 60%. Review by fixing understanding, then retake only after revisiting the lessons; memorizing mock answers inflates scores without improving readiness.

Practice scores in this curriculum are raw percentages, not AWS scaled scores, and they do not predict a pass.

## Quick map from phrases to lessons

| Phrase in the scenario | Revisit |
|---|---|
| Must not leave the EU | [13](../../13-cross-region-resilience/docs/en.md), [29](../../29-data-security-and-privacy/docs/en.md) |
| Least operational overhead for RAG | [16](../../16-vector-store-design/docs/en.md), [18](../../18-query-handling-and-retrieval-access/docs/en.md) |
| Agent must use existing APIs as tools | [22](../../22-mcp-servers-on-lambda-and-ecs/docs/en.md), [23](../../23-agentcore-runtime-gateway-memory/docs/en.md) |
| Block harmful content or PII | [27](../../27-bedrock-guardrails/docs/en.md), [28](../../28-prompt-injection-and-output-validation/docs/en.md) |
| Cut cost without losing quality | [32](../../32-token-and-cost-optimization/docs/en.md) |
| Find why answers got worse | [36](../../36-rag-and-agent-evaluation/docs/en.md), [37](../../37-troubleshooting-genai-applications/docs/en.md) |

## Common traps

- Choosing the option with the most services.
- Ignoring "least operational overhead" and building custom what a managed feature already does.
- Leaving items blank at the end.

## Interactive Lab

```figure
aws-38-aip-scenario-strategy-and-review
```

The Scenario reading figure is a scenario selector. Pick each phrase in the stem option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Take the diagnostic, then fill in a review log with your misses in the format of the reference file. Run the checker to see which domains are weak and how many review hours each needs. Rewrite the deciding constraint for each miss in your own words.

## Shipped Artifact

Start from [`outputs/mock-review-log.json`](../outputs/mock-review-log.json). It records mock results by domain and each missed item's task, missed constraint, and remediation lesson. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/38-aip-scenario-strategy-and-review
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker computes raw domain scores, marks weak domains, and checks that every miss maps to a lesson and a constraint. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

Finish the [capstone](../../39-agentcore-agent-capstone/docs/en.md) before your second full mock. Building it revisits most of the route in one project.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [AWS Certified Generative AI Developer - Professional](https://aws.amazon.com/certification/certified-generative-ai-developer-professional/)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
