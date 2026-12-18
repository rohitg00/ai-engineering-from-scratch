---
slug: how-to-use-promptfoo
type: guide
group: evaluation
title: "How to Use Promptfoo to Test LLM Prompts"
description: "Configure promptfooconfig.yaml, run side-by-side prompt and model evals with npx promptfoo eval, add assertions and inspect results locally."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/10-evaluation
  - phases/05-nlp-foundations-to-advanced/27-llm-evaluation-frameworks
  - phases/14-agent-engineering/30-eval-driven-agent-development
sources:
  - https://www.promptfoo.dev/docs/getting-started/
  - https://www.promptfoo.dev/docs/usage/command-line/
  - https://www.promptfoo.dev/docs/configuration/reference/
faq:
  - q: "Do I need to install Promptfoo globally to run it?"
    a: "No. You can run npx promptfoo@latest init, eval, and view directly with Node.js. Global npm install and Homebrew are also supported."
  - q: "Can Promptfoo test local models like Ollama alongside hosted APIs?"
    a: "Yes. Promptfoo supports over 60 providers, including OpenAI, Anthropic, Google, local Ollama servers, and custom Python or JavaScript providers."
  - q: "Which assertions should I write first in Promptfoo?"
    a: "Start with deterministic assertions such as contains, icontains, regex, or valid JSON checks. Add model-graded assertions only after your deterministic suite passes."
  - q: "How do I run Promptfoo in CI without opening a browser?"
    a: "Run promptfoo eval in CI and save the report or check the exit status. Use promptfoo view locally when you want the interactive browser table."
---

Use Promptfoo when you want to compare prompts, models, and assertions in a version-controlled YAML file and run regressions from the CLI or CI. If you only need Python-native RAG retrieval metrics inside an existing data pipeline, look at [Ragas](/how-to/use-ragas) instead.

## 1. Initialize a Promptfoo project

Run `promptfoo init` with `npx` to scaffold `promptfooconfig.yaml` without a global install. Use `--example getting-started` to see a working layout right away.

```bash
npx promptfoo@latest init --example getting-started
cd getting-started
```

You can also install the CLI globally with `npm install -g promptfoo` or `brew install promptfoo`.

## 2. Define prompts, providers, and test assertions

Edit `promptfooconfig.yaml` to list your prompt templates with `{{variable}}` placeholders, the models to compare, and test cases with assertions.

```yaml
prompts:
  - "Answer from the policy only. If the policy does not cover the question, reply: Not specified in policy. Policy: {{policy}} Question: {{question}}"

providers:
  - openai:gpt-4o-mini
  - ollama:chat:qwen2.5:7b

tests:
  - vars:
      policy: "Monthly plans allow refunds within 14 days."
      question: "What is the refund window for monthly plans?"
    assert:
      - type: icontains
        value: "14 days"
  - vars:
      policy: "Monthly plans allow refunds within 14 days."
      question: "Can I pause a monthly plan?"
    assert:
      - type: icontains
        value: "Not specified in policy"
```

Keep test inputs concrete and tied to real failures from your users. Avoid testing vague style preferences before locking down factual and format requirements.

## 3. Run the evaluation and inspect the matrix

Export `OPENAI_API_KEY`, make sure [Ollama](/how-to/use-ollama) is installed and running, and pull the local model so both providers are ready. Run `promptfoo eval` from `getting-started`, then open the local viewer to compare outputs side by side.

```bash
export OPENAI_API_KEY="sk-..."
ollama pull qwen2.5:7b
npx promptfoo@latest eval
npx promptfoo@latest view
```

Use `-c path/to/config.yaml` when you maintain separate suites for smoke tests, safety checks, and full nightly regressions.

## 4. Organize suites so CI stays fast and honest

| Suite layer | What to include | When to run |
|---|---|---|
| Fast deterministic checks | Format, JSON schema, `contains`, `icontains`, refusal cases | Every pull request |
| Model comparison matrix | Two or more providers on the same frozen test cases | Before switching models |
| Adversarial cases | Prompt injection and out-of-scope inputs | Before each release |

Freeze your baseline dataset in git so score changes reflect real prompt or model changes. Pair Promptfoo with [how to evaluate RAG](/how-to/evaluate-rag) and [how to test an AI agent](/how-to/test-an-ai-agent). Study evaluation design in the [LLM evaluation lesson](/learn/llm-engineering/evaluation) and the [LLM evaluation frameworks lesson](/learn/nlp-foundations-to-advanced/llm-evaluation-frameworks).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `npx promptfoo@latest init`, `eval`, `view` CLI commands | Promptfoo Getting Started | Current docs | 2026-12-18 | Documented only |
| `promptfooconfig.yaml` schema (`prompts`, `providers`, `tests`, `assert`) | Promptfoo Getting Started & Reference | Current docs | 2026-12-18 | Documented only |
| Support for 60+ providers including OpenAI, Anthropic, Ollama, custom code | Promptfoo Getting Started | Current docs | 2026-12-18 | Documented only |
| CLI options `-c/--config`, `--no-interactive`, `view -p/--port` | Promptfoo Command Line docs | Current docs | 2026-12-18 | Documented only |

{{faq}}
