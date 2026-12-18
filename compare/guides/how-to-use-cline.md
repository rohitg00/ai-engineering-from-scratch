---
slug: how-to-use-cline
type: guide
group: coding-agents
title: "How to Use Cline Plan and Act Modes in VS Code"
description: "Plan a one-file Python test in the Cline extension, approve the edit in Act mode, and review the change."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/08-editor-setup
sources:
  - https://docs.cline.bot/getting-started/for-new-coders
  - https://docs.cline.bot/core-workflows/plan-and-act
  - https://docs.cline.bot/features/auto-approve
  - https://platform.claude.com/docs/en/about-claude/pricing
faq:
  - q: "Can Plan mode modify a test file?"
    a: "No. It can inspect the code and discuss a plan. Switch to Act mode to request an edit."
---

Use Cline if you want to plan in VS Code and approve edits as they happen. Skip it if you cannot send code to your selected provider.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Review the plan before switching to Act

Install the Cline IDE extension from the [official setup guide](https://docs.cline.bot/getting-started/for-new-coders). Add a provider in Cline settings. Leave automatic approvals off.

Open Cline in the lab folder. Select **Plan** and send the task. Check the plan for the exact file and expected second batch.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Switch to **Act** and ask Cline to implement the plan. Inspect its edit request before approving. Decline setup commands or edits outside the test file.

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

The IDE setup guide lists pay-as-you-go access, ClinePass, and your own provider key.

For example, [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) lists Sonnet 4.6 at $3 USD per million standard input tokens. Output costs $15 USD per million tokens. Provider rate limits apply.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Extension setup, billing choices and approvals | [Install](https://docs.cline.bot/getting-started/for-new-coders), [Plan and Act](https://docs.cline.bot/core-workflows/plan-and-act), [Auto Approve](https://docs.cline.bot/features/auto-approve) | Cline IDE extension | 2026-12-18 | Documented only. |
| Example token price with your own key | [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) | Claude Sonnet 4.6 standard API | 2026-12-18 | Documented only. |

{{faq}}
