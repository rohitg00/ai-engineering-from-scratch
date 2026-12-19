# ReWOO and Plan-and-Execute: Decoupled Planning

> Your agent reports a population of 503 million. The lookup failed, and the next tool rounded the error code.

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 01 (Agent Loop)
**Time:** ~60 minutes

## Learning Objectives

- Explain when a separate planner reduces the number of input tokens.
- Build a plan and execute its steps in dependency order.
- Block calculations that depend on a failed lookup and keep independent results.
- Decide when a new observation requires a different plan.
- Explain the role of synthetic plans in training web agents.

## The Problem

You need the metro population of the capital of France, rounded to the nearest million. You can specify the calculation before you know the name of the city.

Write the second query as `population of #E1`. If the first search returns Paris, the executor can fill in the city without asking the model to plan again.

Now suppose the second search returns `error: 503 unavailable`. A function that extracts the first number will round 503. By the time the solver sees `503 million`, the calculation looks like a success.

The executor knows exactly which result the calculation needs. Use that information to stop the call.

## The Concept

### The three roles

A ReWOO planner chooses the tools before it sees any observations. It produces a directed acyclic graph (DAG). Each step names a tool and its arguments.

| Role | Input | Output |
|------|-------|--------|
| Planner | User question | Plan with references such as `#E1` |
| Workers | Tool arguments with resolved references | Evidence or a failure for each step |
| Solver | Question, plan and worker results | Answer with any missing facts marked unavailable |

The executor visits each step after its dependencies. Independent steps can run in parallel. The demo runs them sequentially so you can inspect each decision.

### Token cost

In a ReAct loop that keeps the full history, the model reads each observation again on every later turn. If each step adds the same amount of text, the total input across all turns grows quadratically.

ReWOO can use one model call to plan and one to solve. The workers in this example need no model calls.

[Table 2 of the ReWOO paper](https://arxiv.org/pdf/2305.18323#page=7) reports the following results on HotpotQA.

| Method | Average tokens | Accuracy |
|--------|---------------:|---------:|
| ReAct | 9,795.1 | 40.8% |
| ReWOO | 1,986.2 | 42.4% |

ReWOO used about one fifth of the tokens in this experiment. Accuracy rose by 1.6 percentage points. Divide that gain by the original 40.8% to get the relative improvement of about 3.9%.

### A failed step and a blocked step need different fixes

If the population lookup fails, investigate the search service. If rounding never ran because its input was missing, retrying the rounding function cannot help.

Store each outcome in `results`. Copy only successful values into `evidence`, the map that supplies arguments to later tools. A step can run only when every reference it uses appears in that map.

A missing input also blocks indirect consumers. If a report needs both the rounded population and a second city, finding the second city alone cannot complete the report.

### Planner distillation

The planner sees the question before any tools run. You can therefore train a smaller model on question and plan pairs from a larger model. The ReWOO paper describes a 7B planner trained from a 175B teacher.

### Plan-and-Execute

A fixed plan works when a new result changes only an argument. A replanner can change the steps themselves when a result changes the task.

Suppose you need the population within city limits and the search returns a metro area estimate. The call succeeded and the units match. You still need a different source before rounding.

### Plan-and-Act

Plan-and-Act trains a planner for longer tasks such as web navigation. It generates plans from example action sequences. An executor then uses the plan to choose individual actions.

### When to pick which

| Pattern | When |
|---------|------|
| ReAct | You need each observation to choose the next action |
| ReWOO | You know the dependencies before the first tool call |
| Plan-and-Execute | Some results require a change to the remaining steps |
| Plan-and-Act | You can train on long web or mobile action sequences |
| Tree of Thoughts | You can compare several candidate paths before choosing one (Lesson 04) |

For a single lookup and a summary, call the tool directly. A separate planner costs another model call.

```figure
rewoo-plan
```

## Build It

Run either implementation from the lesson directory.

```bash
python3 code/main.py
npx tsx code/main.ts
```

The first run uses a simulated metro population of `11.2 million`. E1 finds Paris, E2 looks up its population, and E3 rounds the result to `11 million`. The demo compares character counts for two execution strategies. The counts depend on how the demo formats the prompts.

The second run introduces a lookup failure and adds an independent search for the capital of Germany. Predict which tools will run before you read the trace.

```text
FAILED LOOKUP
  E1 -> Paris
  E2 -> error: 503 unavailable
  E3 -> blocked: E2
  E4 -> Berlin
```

The solver reports Paris and marks the population unavailable.

The demo reserves the prefix `error:` for tool failures. The registry converts those messages and exceptions into structured failures. In your own tools, return a separate status field so ordinary text cannot change the execution state.

The rounding function also checks the units. Change the failed lookup to return `HTTP 503` and run the demo again. E2 now returns a string that the registry accepts. E3 runs and rejects the malformed input.

### Verify the calls

Run the tests for your implementation.

```bash
python3 -m unittest discover -s code/tests -v
npx tsx --test code/tests/evidence.test.ts
```

Both failure cases produce the same final answer. The tests check that E3 received zero calls in the first case and one in the second. A test that reads only the final answer would miss an unnecessary tool call.

## Use It

Keep the ID and revision of each input used by a calculation. If a source corrects E2, mark E3 and any result derived from E3 as stale. Keep E1 and E4 if their own inputs remain valid.

You can repeat a calculation on the corrected value. If a later step already tried to email the report, check the delivery record first. A timeout leaves delivery uncertain, and repeating the call could send a second copy.

## Ship It

Use `outputs/skill-rewoo-planner.md` to turn a request and a tool catalog into a validated plan. Check which steps can still run if a lookup fails.

## Exercises

1. Add E5 to combine the results of E3 and E4. Verify that a failed E2 blocks E3 and E5 while E4 still runs.
2. Start with a successful four-step plan. Change E2 from `11.2 million metro` to `11.8 million metro`. Recompute E3 and verify that neither capital lookup runs again.
3. Require a city population instead of a metro estimate. Decide what the replanner must change when the source returns the wrong geographic area.
4. Run independent searches in parallel. Compare elapsed time and call counts with the sequential version.
5. Compare the plans of a smaller model and a larger teacher. Count invalid references and unnecessary tool calls separately.

## Key Terms

| Term | Meaning |
|------|---------|
| ReWOO | Reasoning Without Observation. The planner specifies calls before workers collect results. |
| Plan-and-Execute | An executor runs planned steps and can request a revised plan. |
| Plan-and-Act | A planner trained on synthetic plans guides the actions of an executor. |
| Evidence reference | A placeholder such as `#E1` for the successful result of a named step. |
| Planner distillation | Training a smaller planner on plans produced by a larger model. |
| Blocked step | A step the executor skips because a required input is unavailable. |

## Further Reading

- [Xu et al., ReWOO: Decoupling Reasoning from Observations (arXiv:2305.18323)](https://arxiv.org/abs/2305.18323)
- [Erdogan et al., Plan-and-Act (arXiv:2503.09572)](https://arxiv.org/abs/2503.09572)
- [LangGraph Plan-and-Execute tutorial](https://docs.langchain.com/oss/python/langgraph/overview)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
