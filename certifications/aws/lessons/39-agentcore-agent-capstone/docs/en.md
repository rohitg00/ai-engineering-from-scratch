# Capstone: Ship a Guarded Strands Agent with an MCP Tool on AgentCore

> Bring the route together: one agent, one governed tool, guardrails on both sides, and evaluation evidence that it works.

**Type:** Build
**Languages:** Python
**Prerequisites:** [05](../../05-teardown-and-evidence/docs/en.md), [23](../../23-agentcore-runtime-gateway-memory/docs/en.md), [27](../../27-bedrock-guardrails/docs/en.md), [36](../../36-rag-and-agent-evaluation/docs/en.md)
**Time:** ~120 minutes

## Learning Objectives

- Assemble a Strands agent with a versioned prompt and an MCP retrieval tool
- Plan deployment on AgentCore Runtime with Gateway, Memory, Identity, and Observability
- Apply a Bedrock guardrail to every user turn and every answer
- Pass an evaluation suite covering quality, trajectories, attacks, and refusals
- Package an evidence bundle with costs, latency, teardown, and governance records

## The Concept

The capstone joins the route into one deliverable: a claims assistant built as a single Strands agent. It answers policy questions through an MCP retrieval tool, looks up claim status through a second tool, refuses out-of-scope requests, and runs on AgentCore. It is the kind of system the exam describes, and its milestones line up with the hands-on skills AWS tests in its Agentic AI Demonstrated microcredential.

The default path is offline. Every artifact is validated locally from fixtures, with no AWS account required. The live path is optional and budgeted: deploy only with a cost ceiling from [lesson 04](../../04-cost-guardrails/docs/en.md) and tear everything down with evidence from [lesson 05](../../05-teardown-and-evidence/docs/en.md).

## Milestones

1. **Design record.** Requirements, constraints, and decisions with evidence, as in [lesson 11](../../11-genai-solution-design/docs/en.md). Justify a single agent instead of a squad, as in [lesson 20](../../20-strands-agents-and-agent-squad/docs/en.md).
2. **Prompt and tools.** A versioned system prompt ([lesson 19](../../19-prompt-management-and-governance/docs/en.md)), the retrieval tool schema ([lesson 18](../../18-query-handling-and-retrieval-access/docs/en.md)), and a hosting plan for each tool ([lesson 22](../../22-mcp-servers-on-lambda-and-ecs/docs/en.md)).
3. **AgentCore plan.** Runtime session policy, Gateway targets and authorization, Memory strategies with actor-scoped namespaces, and tracing ([lesson 23](../../23-agentcore-runtime-gateway-memory/docs/en.md)).
4. **Safety.** A guardrail on input and output ([lesson 27](../../27-bedrock-guardrails/docs/en.md)), the attack suite ([lesson 28](../../28-prompt-injection-and-output-validation/docs/en.md)), and loop limits with an approval rule for any write tool ([lesson 21](../../21-safeguarded-agent-workflows/docs/en.md)).
5. **Evaluation.** A suite with goal assertions, expected trajectories, at least one refusal, and per-metric thresholds ([lessons 35](../../35-genai-evaluation-systems/docs/en.md) and [36](../../36-rag-and-agent-evaluation/docs/en.md)).
6. **Operations.** Cost per turn ([lesson 32](../../32-token-and-cost-optimization/docs/en.md)), a latency budget ([lesson 33](../../33-latency-and-throughput-optimization/docs/en.md)), a monitoring plan ([lesson 31](../../31-genai-monitoring-and-observability/docs/en.md)), and a runbook ([lesson 37](../../37-troubleshooting-genai-applications/docs/en.md)).
7. **Governance.** A release record with lineage and approval ([lesson 30](../../30-ai-governance-and-responsible-ai/docs/en.md)) and a data protection plan ([lesson 29](../../29-data-security-and-privacy/docs/en.md)).

## The evidence bundle

The checker in this lesson reads one bundle file that points to or summarizes each milestone. It confirms that the pieces agree with each other, which is where real systems fail:

- The prompt version in the governance record is the version the agent uses.
- Every tool the agent can call has a schema, a host, and at least one evaluation scenario.
- The guardrail applies to both input and output, and its version matches the governance record.
- Every attack in the suite is stopped.
- The evaluation run passes every threshold.
- Cost per turn and p95 latency fit their budgets.
- If the live path ran, a teardown record shows every created resource verified absent.

## Grading yourself

Run the checker until it passes. Then read your bundle as a reviewer would: could someone else rebuild your agent from it, explain every decision, and see the proof that it is safe to ship? If the answer is no, the bundle is not done even when the checker passes.

## Common traps

- Building every piece separately so versions drift between files.
- Skipping the refusal and attack scenarios because the happy path works.
- Running the live path without a cost ceiling or teardown evidence.

## Interactive Lab

```figure
aws-39-agentcore-agent-capstone
```

The Capstone cross-check figure is a scenario selector. Pick each bundle change option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

Copy the reference bundle and change the agent's prompt version without updating the governance record. Run the checker and read the mismatch. Then add a third tool with no evaluation scenario. Fix both, and finally write your own bundle for a different domain such as travel or banking.

## Shipped Artifact

Start from [`outputs/capstone-bundle.json`](../outputs/capstone-bundle.json). It summarizes every milestone of the reference claims agent and the cross-references between them. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/39-agentcore-agent-capstone
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker cross-checks versions, tools, safety, evaluation, budgets, and teardown across the bundle. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

This is the capstone for the AIP-C01 route. Keep your passing bundle and checker output with your study notes, and take the second full mock after you finish it.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Strands Agents documentation](https://strandsagents.com/docs/user-guide/sdk/multi-agent/multi-agent-patterns/)
- [Amazon Bedrock AgentCore overview](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/what-is-bedrock-agentcore.html)
- [AWS Agentic AI Demonstrated](https://www.credly.com/org/amazon-web-services/badge/aws-agentic-ai-demonstrated)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
