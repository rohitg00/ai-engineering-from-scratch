# Control Model Behavior with Prompt Design, Context, and Sampling

> Prompts define the task contract, context supplies the working evidence, and sampling parameters control how strictly the model sticks to high-probability tokens.

**Type:** Learn
**Languages:** Python
**Prerequisites:** [Separate Generative AI Capabilities from Foundation Model Limits](../../00-generative-ai-and-model-limits/), [Select the Right Google Foundation Model for the Workload](../../01-gemini-models-and-model-selection/)
**Time:** ~60 minutes

## Learning Objectives

- Define prompt engineering and explain how clear instructions, constraints, and examples steer large language models.
- Select among zero-shot, one-shot, few-shot, role prompting, and prompt chaining based on task complexity and format strictness.
- Apply chain-of-thought (CoT) prompting for multi-step reasoning and ReAct prompting when reasoning must interleave with external tool calls.
- Tune sampling parameters and generation settings: token count, temperature, top-p (nucleus sampling), safety settings, and output length.
- Structure context windows cleanly so stale instructions or irrelevant text do not dilute critical task rules.
- Validate a prompt and sampling specification against determinism, budget, and safety constraints.

## The Problem

A customer-support operations team builds a ticket triage workflow on Gemini. Their first prompt is a single sentence: "Summarize this ticket and pick a priority." They leave temperature at 1.0, provide no examples of priority levels, and paste the entire customer email thread including legal footers and previous unrelated tickets.

The results swing wildly. Identical billing outages are labeled "Low" on Monday and "Urgent" on Tuesday, summaries wander past 400 words, and complex multi-part refund requests skip the policy check altogether.

Before reaching for fine-tuning or a larger model, Google Cloud's exam guide emphasizes mastering prompt engineering, context structuring, and sampling controls. Most early quality failures are specification failures, not model-intelligence failures.

## The Concept

### Prompting techniques from simple to structured

Section 3.2 of the Generative AI Leader exam guide tests when to use each prompting pattern:

| Technique | What you supply | Best use case |
|---|---|---|
| **Zero-shot** | Direct instruction with no examples | Well-understood tasks like simple translation, summarization, or classification |
| **One-shot** | Instruction plus one input-output example | Showing an exact output format or tone when one demonstration removes ambiguity |
| **Few-shot** | Instruction plus several diverse input-output examples | Strict JSON or label consistency, edge-case boundaries, and domain conventions |
| **Role prompting** | Persona, audience, and decision lens (for example, "Act as a compliance auditor") | Tailoring vocabulary, depth, and prioritization to a stakeholder role |
| **Prompt chaining** | Breaking a complex task into sequential prompts where output N feeds prompt N+1 | Multi-stage workflows such as extract -> verify -> draft -> format |

### Advanced reasoning techniques: Chain-of-Thought and ReAct

When a task requires multi-step logic or live external facts, single-pass instructions break down:

- **Chain-of-thought (CoT) prompting:** Instructs the model to work through intermediate reasoning steps before stating the final answer. CoT improves reliability on math, policy eligibility rules, root-cause analysis, and multi-constraint comparisons.
- **ReAct (Reason + Act) prompting:** Interleaves reasoning traces with external tool actions and observations (Think -> Act -> Observe -> Repeat). ReAct is the conceptual bridge between static prompting and tool-using agents: when a question needs a live database lookup or calculator, the model reasons about which tool to call, reads the returned observation, and continues until it can answer with evidence.

```mermaid
flowchart LR
    T["Task Complexity"] --> S{"Single-Step & Clear?"}
    S -->|"Yes"| Z["Zero-Shot / One-Shot"]
    S -->|"Strict Format / Edge Cases"| F["Few-Shot + Role Prompting"]
    S -->|"Multi-Step Logic"| C["Prompt Chaining or Chain-of-Thought"]
    S -->|"Needs Live Tool / Lookup"| R["ReAct (Reason + Act Loop)"]
```

### Controlling generation with sampling parameters and settings

Section 3.3 highlights five runtime controls that shape model behavior without changing weights:

1. **Temperature:** Scales token probability randomness. Lower values (for example, 0.0 to 0.2) produce more deterministic, repeatable outputs for classification, extraction, and compliance summaries. Higher values (for example, 0.7 to 1.0) increase creative variety for brainstorming and marketing copy.
2. **Top-p (nucleus sampling):** Restricts sampling to the smallest set of top tokens whose cumulative probability reaches `p` (for example, `0.9` or `0.95`). Lower `top-p` trims unlikely tail tokens; higher `top-p` widens candidate vocabulary.
3. **Output length (max output tokens):** Caps how many tokens the model may generate, preventing runaway verbosity and controlling latency and cost.
4. **Token count (context budget):** Tracks total input plus output tokens against the model's context window and cost budget. Bloated prompts with irrelevant history increase latency, cost, and distraction.
5. **Safety settings:** Configures content-moderation thresholds (such as hate speech, harassment, sexually explicit content, and dangerous content) appropriate for the organization's risk profile and audience.

### Context hygiene

Even with a large context window, putting everything into one prompt is not free. Keep system rules separated from user input, place authoritative source excerpts clearly delimited, prune stale conversational turns, and specify fallback behavior ("If the policy does not state a cap, respond with `INSUFFICIENT_EVIDENCE`").

## Build It

Author a prompt-and-sampling contract for three enterprise tasks:

1. **Ticket priority classification:** Few-shot examples, low temperature (`<= 0.2`), tight output token cap, strict safety filters.
2. **Multi-step contract compliance review:** Prompt chaining or chain-of-thought with explicit intermediate checks and structured output.
3. **Campaign headline brainstorming:** Role prompting with higher temperature (`0.7` to `0.9`) and wider `top-p` while maintaining brand safety settings.

## Interactive Lab

Adjust task determinism need and reasoning complexity to see how recommended prompting patterns, temperature, and top-p shift together.

```figure
google-02-prompt-sampling
```

## Practice Lab

Run the local prompt-contract validator on the shipped specification, then test what breaks: raise temperature to `0.9` on deterministic ticket classification, set `topP` outside `(0, 1]`, exceed the context token budget, or omit few-shot examples when the pattern requires them.

## Shipped Artifact

`outputs/prompt-contract-spec.json` defines three validated prompt-and-sampling profiles (deterministic triage, chained compliance review, and creative campaign drafting) with explicit token budgets, temperature, top-p, safety thresholds, and example counts.

## Verify It

Run the deterministic validator and unit tests:

```bash
cd certifications/google/lessons/02-prompts-and-context/code
python3 main.py
python3 -m unittest discover tests -v
```

The validator checks parameter bounds, enforces low temperature for deterministic tasks, verifies few-shot example counts and chaining steps, and ensures total token budgets stay within the model's context window.

## Capstone Connection

In Generative AI Leader, you will specify prompting and sampling guardrails to improve output consistency before proposing costly custom training. In Professional Agentic Architect, ReAct loops, context budgets, and deterministic structured outputs form the foundation of reliable ADK agents.

## Use It

Review these six fields before moving any prompt from playground testing to production:

```text
Technique: zero-shot | one-shot | few-shot | role | chaining | CoT | ReAct
Determinism mode: deterministic (temp <= 0.2) | balanced (0.3-0.5) | creative (0.7-0.9)
Top-p and max output tokens:
Context budget (input + output <= window):
Safety settings profile:
Explicit fallback when evidence is missing:
```

## Exam Decision Patterns

- Questions asking for consistent JSON labels or nuanced classification categories point to **few-shot prompting** plus **low temperature**.
- Questions describing a complex document workflow failing in one giant prompt point to **prompt chaining**.
- Questions asking how to improve multi-step reasoning transparency point to **chain-of-thought prompting**.
- Questions where the model must reason and call external search or APIs iteratively point to **ReAct prompting**.
- Questions asking how to make outputs more focused and repeatable point to lowering **temperature** and tightening **top-p**.

## Common Traps

- Setting high temperature on extraction, classification, or policy-quoting tasks.
- Confusing prompt tuning (learning soft prompt vectors through training) with prompt engineering (crafting natural-language instructions and examples).
- Treating a large context window as permission to dump uncurated, contradictory documents into every request.
- Relying on chain-of-thought alone when the missing ingredient is up-to-date external facts (which requires grounding or ReAct tool calls).

## Exercises

1. Rewrite a vague one-line business prompt using role prompting, three few-shot examples, and an explicit missing-evidence fallback.
2. Split a complex RFP-drafting workflow into a three-stage prompt chain and define the exact schema passed between stages.
3. Compare outputs at temperature `0.0`, `0.4`, and `0.9` on both a structured extraction task and a brainstorming task.
4. Trace a ReAct loop (Thought, Action, Observation, Final Answer) for an agent checking current order status before issuing a refund quote.

## Key Terms

| Term | Meaning |
|---|---|
| Prompt engineering | Designing instructions, context, and examples to guide LLM behavior without changing weights |
| Few-shot prompting | Supplying multiple input-output examples inside the prompt to teach format and boundaries |
| Prompt chaining | Breaking a complex task into sequential prompts where each output feeds the next step |
| Chain-of-thought (CoT) | Prompting a model to generate intermediate reasoning steps before its final answer |
| ReAct prompting | Interleaving model reasoning steps with external tool actions and observations |
| Temperature | A sampling parameter controlling randomness; lower values yield more deterministic outputs |
| Top-p (nucleus sampling) | A sampling cutoff keeping only the smallest set of top tokens whose probabilities sum to p |

## Further Reading

- [Google Cloud Generative AI Leader exam guide](https://services.google.com/fh/files/misc/generative_ai_leader_exam_guide_english.pdf)
- [Prompt design strategies in Google AI](https://ai.google.dev/gemini-api/docs/prompting-strategies)
- [Prompt engineering overview on Google Cloud](https://cloud.google.com/discover/what-is-prompt-engineering)
- [Context Engineering deep dive](../../../../../phases/11-llm-engineering/05-context-engineering/)
