---
slug: how-to-use-cursor
type: guide
group: coding-agents
title: "How to Use Cursor's Agent in Grok Build"
description: "Open the AEFS Python lesson in Cursor, scope one agent edit, and check the diff without starting a cloud task."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/08-editor-setup
sources:
  - https://cursor.com/download
  - https://cursor.com/docs/agent/overview
  - https://cursor.com/pricing
faq:
  - q: "Do I need a cloud agent for this task?"
    a: "No. Open the clone in the editor and use Agent there. Review the local diff before you commit."
---

Use Cursor if you want to work in an editor with the agent and diff in view. Skip it if you want to keep a different editor. The current Cursor agent docs call the product Grok Build.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Limit the editor agent to the batch test

Install the [Cursor editor](https://cursor.com/download) or open your existing installation. Open the lab folder and navigate to the test class `BatchTests`. Open Agent in the side panel with `Ctrl+I` on Windows or Linux, or `Cmd+I` on macOS.

Select an available model. Ask for the file path and assertion first. Send the task only once you agree with the scope.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Inspect the changes in the editor before keeping them. Run the tests from your terminal so you can see the result even if Agent stops early.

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

The [current pricing page](https://cursor.com/pricing) lists The X Subscription Plus at $8 USD per month. It labels Plus usage Basic and Free usage Limited. If you have a legacy Cursor plan, check your account before switching.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Editor download and Agent side panel | [Download](https://cursor.com/download), [Agent overview](https://cursor.com/docs/agent/overview) | Cursor editor / Grok Build Agent | 2026-12-18 | Documented only. |
| New plan price and usage labels | [Pricing](https://cursor.com/pricing) | The X Subscription Plus | 2026-12-18 | Documented only. |

{{faq}}
