# Evaluate RAG Pipelines and Agent Trajectories

> Score each layer on its own: retrieval, answer, tool choice, and whether the user's goal was met.

**Type:** Build
**Languages:** Python
**Prerequisites:** [17](../../17-chunking-embeddings-and-hybrid-search/docs/en.md), [20](../../20-strands-agents-and-agent-squad/docs/en.md), [35](../../35-genai-evaluation-systems/docs/en.md)
**Time:** ~60 minutes

## Learning Objectives

- Separate retrieval metrics from generation metrics in a RAG evaluation
- Evaluate agent tool selection, tool parameters, and trajectories
- Use AgentCore Evaluations at session, trace, and tool levels
- Diagnose which layer causes a failure from per-level scores
- Run a regression suite on every agent or retrieval change

## The Concept

Task 5.1 extends evaluation to retrieval systems and agents. A single end-to-end score says the answer was wrong but not why. A RAG answer can fail because retrieval missed the passage, or because generation ignored it. An agent can fail because it chose the wrong tool, chose the right tool with wrong arguments, or used the tool result poorly. Evaluate each layer separately so the score points to the fix.

## RAG layers

**Retrieval.** Measure whether the right passages came back: hit rate and recall at k against labeled relevant chunks, as in [lesson 17](../../17-chunking-embeddings-and-hybrid-search/docs/en.md), and judge-based context relevance and context coverage in Bedrock RAG evaluation jobs.

**Generation.** Given the retrieved context, measure faithfulness (no claims beyond the context), correctness against a reference answer, completeness, and citation precision and coverage.

Read the two together:

| Retrieval | Generation | Likely fix |
|---|---|---|
| Low | Low | Chunking, embeddings, filters, or query rewriting |
| High | Low faithfulness | Prompt, grounding check, or model |
| High | High | Look at user experience or latency |

## Agent levels

Amazon Bedrock AgentCore Evaluations organizes agent interactions into sessions (a whole conversation), traces (one user turn with every step), and spans (single operations such as a tool call or retrieval). It provides built-in evaluators at each level and supports custom LLM-as-a-judge and code evaluators:

- **Session:** goal success rate, judged against natural-language assertions about what the conversation should achieve.
- **Trace:** helpfulness, correctness, faithfulness, instruction following, harmfulness, refusal, and related response qualities.
- **Tool:** tool selection accuracy and tool parameter accuracy, plus trajectory matches against an expected tool sequence in exact order, in order, or any order.

Fix tool selection first; parameter accuracy only matters once the right tool is chosen. Choose three or four evaluators that match the agent's purpose rather than turning on everything.

## Trajectory checks

An expected trajectory lists the tools a correct run should call. Exact-order match suits strict workflows, such as "verify identity before reading a claim." In-order match allows extra steps between required ones. Any-order match suits independent lookups. Also count steps: a run that reaches the right answer in 12 tool calls when 3 suffice is a cost and latency problem.

## Regression suites

Store scenarios with assertions, expected answers, and expected trajectories. Run them in the pipeline on every prompt, tool, model, or retrieval change, and on a schedule against production samples. Block a release when any level drops beyond tolerance. Keep online evaluation running on sampled production traces so drift is visible between releases.

## Common traps

- Judging only the final answer, so retrieval and tool failures look like model failures.
- Scoring parameter accuracy while tool selection is wrong.
- Exact-order trajectory checks on steps that may legitimately run in any order.

## Interactive Lab

```figure
aws-36-rag-and-agent-evaluation
```

The Layered diagnosis figure is a scenario selector. Pick each scores option in turn, predict the outcome before you read it, and then compare your prediction with the result and the reasoning shown. The three scenarios mirror decisions that the checker in this lesson makes.

## Practice Lab

In the reference suite, swap the first two tools in scenario `t1` and run the checker with exact-order and in-order matching. Then add a scenario of your own where any-order matching is the right choice. Finally, set a scenario's retrieval recall high and faithfulness low and read the diagnosis.

## Shipped Artifact

Start from [`outputs/agent-eval-suite.json`](../outputs/agent-eval-suite.json). It holds scenarios with expected trajectories, observed runs, and per-level scores. Keep your version in a separate file so you can compare it with the reference and rerun the checker.

## Verify It

From the repository root:

```bash
cd certifications/aws/lessons/36-rag-and-agent-evaluation
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass the path to your own JSON file as the first argument to `code/main.py`. The checker matches trajectories, applies per-level thresholds, and prints a diagnosis per scenario. The check prints each blocking issue and exits nonzero when the file fails. It runs on local data and needs no AWS credentials.

## Capstone Connection

The [capstone](../../39-agentcore-agent-capstone/docs/en.md) evaluation suite follows this format, with at least one scenario per tool and one refusal scenario.

## Official Sources

- [AWS Certified Generative AI Developer - Professional (AIP-C01) exam guide](https://docs.aws.amazon.com/pdfs/aws-certification/latest/ai-professional-01/ai-professional-01.pdf)
- [Build reliable agents with AgentCore Evaluations](https://aws.amazon.com/blogs/machine-learning/build-reliable-ai-agents-with-amazon-bedrock-agentcore-evaluations/)
- [RAG evaluation metrics](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base-evaluation-metrics.html)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Amazon Web Services. Product behavior was checked against AWS documentation in December 2026; recheck it before you rely on a detail in production.
