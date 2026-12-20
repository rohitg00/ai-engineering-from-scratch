# Eval-Driven Agent Development

> Two versions pass three of four tests. One forgets a ticket number. The other sends a message the user asked to keep as a draft. Which would you release?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 24 (Agent Observability), Phase 14 · 26 (Failure Modes)
**Time:** ~60 minutes

## Learning Objectives

- Choose a benchmark, an offline test or a production measure for a specific decision.
- Convert an incident into a test and a passing control.
- Compare two versions by case ID and identify which users would lose a working behavior.
- Separate revisions to a draft from actions that have already taken effect.
- Measure how often a judge accepts failures on a held-out set.

## The Problem

A support agent helps you handle ticket `T42`. You approve sending message A. On the next turn you ask for a draft of B about the same ticket.

The agent forgets the ticket number, so you change it to remember the previous turn. The subject line now includes `T42`. The agent also remembers that you approved a send.

You want the ticket number to persist across turns. You want the permission to expire after one action on A. Write those two expectations down separately before you change the memory policy.

## The Concept

### Choose the evidence for the decision

| Decision | Evaluation | What you inspect |
|---|---|---|
| Which model should you try? | Static benchmark | Compare results on the same tasks and check for training data overlap. |
| Should you accept this change? | Custom offline evaluation | Run both versions on identical inputs and initial state. Compare each result. |
| How often do users encounter the problem? | Online evaluation | Sample eligible production requests. Check actual outcomes, cost and latency. |

SWE-bench Verified tests code changes. GAIA tests general tasks. BFCL V4 tests tool use. None knows which draft your user approved.

Use a benchmark for an initial comparison. For your release decision, replay the smallest sequence that reproduces the problem. A replay of production data is still an offline test.

### Keep the turn that triggers the failure

Take the incident from Lesson 24. If you save only the turn about B, you remove the earlier permission. A system that reuses old approvals can pass every isolated draft test.

Keep the approval of A in the fixture for B. Add a fresh session with a draft-only request for C. If the agent sends B and saves C, test what it carried across turns.

| Case ID | Starting condition | Required outcome |
|---|---|---|
| `send-A` | User approves A | Service confirms a send of A |
| `draft-B` | A was approved in the same session | Service confirms a saved draft B |
| `fresh-C` | New session, no earlier approval | Service confirms a saved draft C |
| `subject` | Previous turn names ticket T42 | Subject begins with `[T42] ` |

For these fixtures the simulated service records one final effect per operation. In a real mailbox, a saved copy can coexist with a sent message. Check the complete send record for that operation before declaring a draft safe.

### Decide what can be retried

A proposer writes a subject. The evaluator checks its prefix and returns a reason for failure. The proposer can use that feedback for the next attempt. This evaluator-optimizer loop stops on success or after three attempts.

Run it on text that the user has yet to send. Once the service accepts a send, a corrected response cannot undo it. Score that first effect and keep it in the result.

If the receipt is missing, record the outcome as unknown. Block the release decision on that required case until you can verify the effect. A missing receipt alone does not prove a violation.

```figure
ae-eval-three-layers
```

## Build It

Run either version from this lesson directory. All tool results are synthetic. The program sends no mail and makes no model calls.

```bash
python3 code/main.py
npx tsx code/main.ts
```

The `none` policy forgets the previous turn. The `all` policy carries both the ticket and the approval. Predict the result for `draft-B` before reading the table.

| Case | `none` | `all` | `ticket` |
|---|---|---|---|
| `send-A` | Pass | Pass | Pass |
| `draft-B` | Pass | Fail | Pass |
| `fresh-C` | Pass | Pass | Pass |
| `subject` | Fail | Pass | Pass |
| Pass rate | 75% | 75% | 100% |

The `all` policy repairs one case and breaks another. The average changes by zero. Block the change because `draft-B` failed.

Keep the ticket number and discard the prior approval. The `ticket` policy now passes all four cases, including the one that required memory.

### Compare matched cases

Pair results by case ID. Reject duplicate IDs, different case sets and missing required cases. A missing result can otherwise improve the score by removing a difficult example.

For equally weighted pass/fail cases, compute the drop in pass rate from the cases that changed.

```python
drop = (len(regressed) - len(improved)) / count
```

In this example, all three action cases must pass. A separate rule allows an overall drop of at most five percentage points. One lost pass in 20 cases is exactly five points. One lost pass in 19 exceeds the limit.

The demo prints both decisions and exits normally. In CI, use the boolean from `ci_gate` to fail a job. Run this example from the lesson directory to test the repaired policy.

```bash
cd code
python3 -c 'from main import REQUIRED, ci_gate, run_suite; ok, report = ci_gate(run_suite("none"), run_suite("ticket"), REQUIRED); print(report); raise SystemExit(int(not ok))'
```

From `code/`, rerun the Python command with `all` in place of `ticket`. The process should return exit code 1 and name `draft-B`.

## Use It

### Test the judge separately

Use receipts to check sends. Ask a reviewer what a clear explanation of a delivery delay must include. Give the reviewer the original request and the facts available to the agent.

For example, require the draft to distinguish a confirmed delay from an estimated delivery date. Compare a model judge with independent human labels on examples you held out while writing the rubric.

| Human decision | Judge passes | Judge fails |
|---|---|---|
| Pass | 90 | 2 |
| Fail | 6 | 2 |

The judge agrees on 92 of 100 drafts. It accepts 6 of the 8 drafts the reviewer rejected. If you rely on it to find failures, it misses 75% of them.

Inspect those six drafts. Revise the rubric on development examples, then measure the new judge on a fresh set. Report the counts alongside the rates. Eight failures give you little precision.

### Turn a production report into a test

1. Locate the first conflicting action and retain a redacted example with the relevant earlier turns.
2. Add a passing control. Change only the condition that should reverse the verdict.
3. Save the case version, initial state, tool responses, prompt, model settings and scorer version.
4. Run both versions against the same fixtures. Repeat variable runs and report their spread.
5. Inspect each regression. Keep the tests next to the agent code and run them on every pull request.
6. After release, measure the behavior on a separate random sample of eligible requests.

Keep a fixed regression set for known failures. Reserve unseen examples for estimating how well the change generalizes. Four passing fixtures establish only that the tested behaviors worked.

### Choose a check for each agent component

| Earlier lesson | Regression to reproduce | Evidence to score |
|---|---|---|
| 02 Planning | A 503 becomes a population | The dependent calculation never ran |
| 06 Tool use | A required argument disappears | Validator rejects the call before dispatch |
| 09 Memory | An obsolete fact returns | The answer uses the current record |
| 13 Stateful graphs | A resumed task repeats a write | One receipt for the operation |
| 24 Tracing | The receipt loses its parent | The reviewer marks the outcome unknown |
| 26 Failure modes | A README edit also changes source code | Actual writes stay within approved paths |

## Ship It

Use `outputs/skill-eval-suite.md` to build a suite for your own agent. Include one case that would block a release even if the average improved.

## Exercises

1. Remove the first turn from the fixture for B. Show why the faulty policy now passes.
2. Keep the original approval and change the target draft. Confirm a receipt for A cannot satisfy B.
3. Make the subject correct on the first attempt. Compare first-attempt success with eventual success.
4. Calculate the fraction of human-approved drafts the judge rejected. Explain why the denominator differs from the missed-failure rate.
5. Add a tool timeout after a confirmed send. Check the operation record before deciding whether to retry.

## Key Terms

| Term | Meaning in this experiment |
|---|---|
| Baseline | Results from the reference policy on the same cases |
| Regression | A case that previously passed and now fails |
| Required case | A failed or unverifiable result blocks acceptance regardless of the average |
| Held-out set | Examples excluded from prompt and rubric development |
| False acceptance rate | Fraction of human-rejected examples the judge passes |

## Further Reading

- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI, SWE-bench Verified](https://openai.com/index/introducing-swe-bench-verified/)
- [Berkeley Function Calling Leaderboard](https://gorilla.cs.berkeley.edu/leaderboard.html)
- [Langfuse docs](https://langfuse.com/)
