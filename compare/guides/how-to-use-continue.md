---
slug: how-to-use-continue
type: guide
group: coding-agents
title: "How to Use Continue's VS Code Agent on an Existing Setup"
description: "Use an existing Continue extension with a tool-capable model, plan an AEFS test, and review one approved edit."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/08-editor-setup
sources:
  - https://github.com/continuedev/continue
  - https://continue.dev/
  - https://docs.continue.dev/ide-extensions/agent/quick-start
  - https://docs.continue.dev/customize/model-providers/overview
  - https://platform.claude.com/docs/en/about-claude/pricing
faq:
  - q: "What does Not Supported mean in the mode picker?"
    a: "The model or provider does not support tools, or the extension lacks tool support for that model."
---

Use Continue for this exercise if you already have a working extension and a model that supports tool use. Skip it for a new team rollout. The upstream repository is archived.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Check model support, then approve one edit

Open the lab in VS Code with your existing Continue extension. Choose a [configured provider](https://docs.continue.dev/customize/model-providers/overview) that supports tools.

Select **Plan** below the chat box. If the picker shows **Not Supported**, change the model or provider before continuing. Ask what test is missing, then select **Agent** and send the task.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Select **Continue** only on tool calls needed for the test. Reject unexpected requests with **Cancel**. If the extension cannot act, add the reference assertion manually to finish the exercise.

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

This exercise assumes you already have the extension. Model cost and limits come from the configured provider. For example, [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) lists Sonnet 4.6 at $3 USD per million standard input tokens and $15 per million output tokens.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Maintenance status | [Upstream repository](https://github.com/continuedev/continue), [Acquisition notice](https://continue.dev/) | Continue project | 2026-12-18 | Documented only. |
| Model support, modes and tool approvals | [Agent quick start](https://docs.continue.dev/ide-extensions/agent/quick-start), [Providers](https://docs.continue.dev/customize/model-providers/overview) | Continue IDE extension | 2026-12-18 | Documented only. |
| Example API price | [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) | Claude Sonnet 4.6 standard API | 2026-12-18 | Documented only. |

{{faq}}
