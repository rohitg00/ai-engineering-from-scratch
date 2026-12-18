---
slug: how-to-use-windsurf
type: guide
group: coding-agents
title: "How to Use Windsurf's Successor, Devin Desktop"
description: "Find the Windsurf editor in Devin Desktop, use Devin Local for one Python test, and check the local changes."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/08-editor-setup
sources:
  - https://docs.devin.ai/desktop/devin-desktop-faq
  - https://docs.devin.ai/desktop/devin-local/modes
  - https://docs.devin.ai/desktop/devin-local/permissions
  - https://docs.windsurf.com/windsurf/cascade/cascade
  - https://devin.ai/pricing
  - https://docs.devin.ai/desktop/getting-started
faq:
  - q: "Can I start a new Cascade session in current Devin Desktop?"
    a: "No. The official migration docs say Cascade is legacy and new sessions start with Devin Local."
---

Use Devin Desktop if you want to keep your Windsurf editor setup and run the agent locally. Skip it if you need to start a new Cascade session. Current releases use Devin Local for new work.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Start Devin Local in your editor

Install or update to [Devin Desktop](https://docs.devin.ai/desktop/getting-started). Sign in and open the local lab folder. Select **Devin Local**, not Devin Cloud. If you used Windsurf before, check the [transition FAQ](https://docs.devin.ai/desktop/devin-desktop-faq) for settings and plan information.

Select **Ask** mode. Ask which test class covers partial batches.

Before switching to **Code**, add a user-level **Ask** rule for workspace file writes in [Devin Local settings](https://docs.devin.ai/desktop/devin-local/permissions). Code mode can approve workspace edits without prompting if you set only a project rule. Select **Code** mode and send the task.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Approve only edits to the requested test file. Decline actions that leave the lab directory.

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

[Devin pricing](https://devin.ai/pricing) lists Pro at $20 USD per month with daily and weekly usage allowances. The transition FAQ says legacy Windsurf plans keep their existing pricing and billing model.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Windsurf transition and Devin Local modes | [Transition FAQ](https://docs.devin.ai/desktop/devin-desktop-faq), [Modes](https://docs.devin.ai/desktop/devin-local/modes), [Legacy Cascade](https://docs.windsurf.com/windsurf/cascade/cascade) | Devin Desktop | 2026-12-18 | Documented only. |
| User-level rules for edit approvals | [Permissions](https://docs.devin.ai/desktop/devin-local/permissions) | Devin Desktop | 2026-12-18 | Documented only. |
| Monthly price and legacy billing | [Pricing](https://devin.ai/pricing), [Transition FAQ](https://docs.devin.ai/desktop/devin-desktop-faq) | Devin Pro / legacy Windsurf plans | 2026-12-18 | Documented only. |

{{faq}}
