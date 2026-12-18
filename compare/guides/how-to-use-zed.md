---
slug: how-to-use-zed
type: guide
group: coding-agents
title: "How to Use Zed's Agent Panel for a Python Test"
description: "Start a native Zed Agent thread, give it the AEFS test file, and inspect the proposed patch in Review Changes."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/08-editor-setup
sources:
  - https://zed.dev/docs/ai/configuration
  - https://zed.dev/docs/ai/agent-panel
  - https://zed.dev/docs/ai/agent-profiles
  - https://zed.dev/pricing
faq:
  - q: "Do I need an external agent in Zed for this exercise?"
    a: "No. Use a native Zed Agent thread. An external agent uses its own setup and billing."
---

Use Zed Agent if you already edit in Zed and want to review the patch next to the source. Skip the native agent if you need another harness with its own configuration.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Attach the test file to a native Zed Agent thread

Open the lab folder in Zed. Configure a model using the [AI quick start](https://zed.dev/docs/ai/configuration). Open the Agent Panel and start a native Zed Agent thread.

Select the **Write** profile and a model that supports tool calls. Use an `@` mention to attach the lesson test file. Send the task.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Click **Review Changes** in the panel. Open the test diff and check the file and assertion before keeping the change.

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

[Zed pricing](https://zed.dev/pricing) lists Pro at $10 USD per month with $5 in included token usage. Usage beyond that costs the API list price plus 10%. Your own API key uses separate provider billing.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Model setup, file context and diff review | [AI quick start](https://zed.dev/docs/ai/configuration), [Agent Panel](https://zed.dev/docs/ai/agent-panel) | Native Zed Agent | 2026-12-18 | Documented only. |
| Write profile enables edits | [Agent profiles](https://zed.dev/docs/ai/agent-profiles) | Native Zed Agent | 2026-12-18 | Documented only. |
| Monthly price and hosted model usage | [Pricing](https://zed.dev/pricing) | Zed Pro | 2026-12-18 | Documented only. |

{{faq}}
