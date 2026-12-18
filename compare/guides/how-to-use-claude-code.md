---
slug: how-to-use-claude-code
type: guide
group: coding-agents
title: "How to Use Claude Code for a Small Python Change"
description: "Use Claude Code in plan mode, approve one test edit, and check the diff and Python tests yourself."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/15-autonomous-systems/10-claude-code-permission-modes
sources:
  - https://code.claude.com/docs/en/quickstart
  - https://code.claude.com/docs/en/permissions
  - https://claude.com/pricing
faq:
  - q: "Does `CLAUDE.md` enforce write permissions?"
    a: "No. It provides instructions. Claude Code permission rules control which tool actions are allowed."
---

Use Claude Code if you want a terminal agent that can explain a change before it edits. Skip it if your repository cannot be sent to your configured model service.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Plan in Claude Code, then permit the edit

Install Claude Code using the [official setup guide](https://code.claude.com/docs/en/quickstart). From the lab directory, start a planning session.

```bash
claude --version
claude --permission-mode plan
```

Follow the sign-in prompt. Ask Claude Code to read the batch tests and propose the one assertion below without editing.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Check that the plan keeps the second batch, `[2, 3]`. Leave plan mode and keep manual approvals on. Ask it to apply only that test. Open `/permissions` to inspect saved rules if the tool does not prompt when you expect it to.

## 3. Verify the test and review the diff

Run the test suite yourself. Check that the diff adds one test and leaves the implementation alone.

```bash
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
git status --short
git diff -- phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py
```

The test run should end in `OK` and include one more test than the baseline. The reference assertion is:

```python
self.assertEqual(list(batches(range(4), 2, drop_last=True)), [[0, 1], [2, 3]])
```

## Pricing and limits

[Claude pricing](https://claude.com/pricing) lists Pro at $20 USD billed monthly. Pro has usage limits, including five-hour and weekly limits. Claude Console API billing is separate from a Pro subscription.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install and permission controls | [Quickstart](https://code.claude.com/docs/en/quickstart), [Permissions](https://code.claude.com/docs/en/permissions) | Claude Code 2.1.352 | 2026-12-18 | Firsthand: version and help. Sign-in, plan and edit: documented only. |
| Monthly price and usage limits | [Pricing](https://claude.com/pricing) | Claude Pro | 2026-12-18 | Documented only. |

{{faq}}
