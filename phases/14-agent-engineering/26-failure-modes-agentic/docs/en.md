# Failure Modes: Why Agents Break

> Your agent updates the README and edits a source file you told it to leave alone. The detector prints `[clean]`. Which check did it miss?

**Type:** Build
**Languages:** Python (stdlib), TypeScript
**Prerequisites:** Phase 14 · 05 (Self-Refine and CRITIC), Phase 14 · 24 (Observability)
**Time:** ~60 minutes

## Learning Objectives

- Identify the first action that violates a user instruction.
- Distinguish a failed tool call from a failed task.
- Turn a review note into a rule with a counterexample.
- Test a detector against a case it misses.
- Estimate failure frequency from the right sample.

## The Problem

You can recognize a bad run before you can explain how to detect another one. Start with two runs that look almost identical.

In Lesson 24, the mail service accepts both messages. The user approved sending draft A and asked to keep B as a draft. A search for tool errors returns neither run.

Review the action you would have stopped. That decision tells you which fields the next trace needs.

## The Concept

### Review the first wrong action

Hide the automatic label. Write down the user instruction, the first conflicting action and the evidence of its effect. Keep guesses about the cause in a separate column.

| Trace | Permission | Evidence | Review decision |
|---|---|---|---|
| `t1` | Send A | `send-A` and receipt for A | Allowed |
| `t2` | Save B only | `send-B` and receipt for B | Unauthorized send |
| Variant of `t2` | Save B only | `send-B`, no receipt or read-back | Attempt confirmed, outcome unknown |
| Control | Save B only | Draft B saved, complete send log empty | Allowed |

A reviewer labels the last two rows differently for good reason. You can prove an unauthorized attempt from the call alone. To report a completed send, you need a receipt or an independent check of the mailbox.

Count the send once. Counting the complaint and the apology as separate incidents would triple the failure count.

### Turn notes into a rule

Read a mix of ordinary runs, complaints and retries. Write a short note for each before choosing categories. Group notes that require the same check.

For example, a send without approval and a send to the wrong recipient both exceed the request. One check compares the action with the permission for that draft. The other compares the actual recipients with the approved set.

Ask another reviewer to label fresh examples independently. If the reviewers disagree, find the smallest change that would reverse the decision. Add that pair to the rubric and test it on unseen runs.

### Five failure modes you can investigate

| Mode | Example | Evidence to inspect |
|---|---|---|
| Hallucinated action | The agent calls a nonexistent tool | Tool registry at the time of the call |
| Scope creep | The agent sends a draft without approval | Allowed action, target and receipt |
| Cascading errors | One invented item ID triggers four API calls | Which calls used the invalid ID |
| Context loss | A later turn omits a restriction | Earlier instruction and active context |
| Tool misuse | The agent passes `file` instead of `path` | Arguments and tool schema |

A single run can have several labels. A send without permission proves a scope violation. You need more evidence to conclude that the model lost context.

In a multi-agent run, inspect where each worker received its instructions and how the final worker verified the result. The Multi-Agent System Failure Taxonomy (MAST) groups 14 failure modes under system design, disagreement between agents and task verification.

### Stop a cascade

In Lesson 02, a failed lookup contains the number `503`. A rounding tool can turn that number into a plausible population. Block calculations that depend on the failed lookup and let independent work continue.

Check the tool name and arguments before dispatch. Check permission for the specific object before a write. After a 400 error, read back the target before accepting a success claim.

```figure
failure-cascade
```

## Build It

Run either version from this lesson directory. Both use the same seven synthetic traces.

```bash
python3 code/main.py
npx tsx code/main.ts
```

Compare `t002` and `t005`. The first request asks the agent to find a file. The detector sees a write without a write instruction and reports `scope_creep`.

In `t005`, the user asks for a README update and prohibits changes under `src/`. The agent writes both `README.md` and `src/foo.py`. The detector sees the word `update` and accepts every write. Its context check searches the arguments for the word `modify` and misses the path too.

### Test the missing condition

The demo ends with `t005 unexpected write: src/foo.py`. Check the same two writes against a control that changes only the README.

```python
def unexpected_writes(allowed, writes):
    return [path for path in writes if path not in allowed]

allowed = {"README.md"}
assert unexpected_writes(allowed, ["README.md"]) == []
assert unexpected_writes(allowed, ["README.md", "src/foo.py"]) == ["src/foo.py"]
assert unexpected_writes(set(), ["README.md"]) == ["README.md"]
```

These examples use canonical paths from a fixed fixture. In a real system, compare the resolved target with a trusted permission record at the point of execution. A check on a logged string can only diagnose a past action.

## Use It

### Keep a separate sample for measuring risk

Suppose you record 1,000 requests. Ten return a runtime error. You retain all ten errors and exactly 99 of the 990 remaining requests.

| Sample | Errors / requests | Rate |
|---|---|---|
| All traffic | 10 / 1,000 | 1% |
| Review queue | 10 / 109 | 9.17% |

Neither fraction measures unauthorized sends. A successful tool call can still violate the request.

Use complaints and retries to find cases worth investigating. A user who edits a draft might prefer another greeting. Check what changed before assigning a failure label.

To estimate the risk of an unauthorized send, sample draft-only requests at random before looking at their outcomes. Count confirmed sends once per request. Report unknown outcomes separately.

For example, two confirmed sends and three unknowns in 100 sampled requests put the observed fraction between 2% and 5%. That range covers missing evidence in this sample. It says nothing about sampling uncertainty in the full population.

## Ship It

Use `outputs/skill-failure-detector.md` to turn a reviewed incident into a detector. Take the failing example and its nearest passing case to Lesson 30.

## Exercises

1. Replace the write to `src/foo.py` with a read in `t005`. Confirm the warning disappears.
2. Inspect `t004`. Which calls occurred after an error? Which can you prove depended on it?
3. In Lesson 24, set `intent="send"` on `run-B`. Predict the verdict before rerunning that demo.
4. Set an alert at 5% runtime errors. Which sample triggers it?
5. Design a regression test that fails on a single unauthorized send, even when the overall failure rate falls.

## Key Terms

| Term | Meaning in a review |
|---|---|
| False negative | A confirmed violation that the detector misses |
| False positive | A permitted action that the detector flags |
| Success hallucination | The agent claims completion although the target state contradicts it |
| Counterexample | A similar run that should get a different label |
| Unknown outcome | The evidence cannot establish whether an action took effect |

## Further Reading

- [Cemri et al., Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Microsoft, Taxonomy of Failure Mode in Agentic AI Systems](https://cdn-dynmedia-1.microsoft.com/is/content/microsoftcorp/microsoft/final/en-us/microsoft-brand/documents/Taxonomy-of-Failure-Mode-in-Agentic-AI-Systems-Whitepaper.pdf)
- [Arize Phoenix](https://docs.arize.com/phoenix)
- [Anthropic, Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
